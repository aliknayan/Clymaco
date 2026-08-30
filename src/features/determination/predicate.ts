import { z } from 'zod';

/**
 * The rule predicate format, specification section 7.3.
 *
 * Pure. No I/O, no network, no clock, no model. Everything time dependent
 * arrives as a fact, so the same predicate over the same facts always gives the
 * same answer, today and in five years when somebody re-runs a determination to
 * find out what they were told.
 */

export const COMPARISON_OPS = ['eq', 'neq', 'in', 'not_in', 'gt', 'gte', 'lt', 'lte'] as const;
export type ComparisonOp = (typeof COMPARISON_OPS)[number];

export type FactValue = string | number | boolean | string[] | null;
export type Facts = Record<string, FactValue>;

export type LeafNode = { fact: string; op: ComparisonOp; value: unknown };
export type PredicateNode =
  { all: PredicateNode[] } | { any: PredicateNode[] } | { not: PredicateNode } | LeafNode;

const leafSchema = z.object({
  fact: z.string().min(1).max(96),
  op: z.enum(COMPARISON_OPS),
  value: z.unknown(),
});

export const predicateSchema: z.ZodType<PredicateNode> = z.lazy(() =>
  z.union([
    z.object({ all: z.array(predicateSchema).min(1) }),
    z.object({ any: z.array(predicateSchema).min(1) }),
    z.object({ not: predicateSchema }),
    leafSchema,
  ]),
);

/**
 * Three valued, and the third value is the point of the whole design. A fact the
 * client never supplied is `unknown`, never `false`. A rule that evaluates to
 * unknown does not fire, and says which facts it wanted.
 */
export type Ternary = true | false | 'unknown';

export class PredicateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PredicateError';
  }
}

function isLeaf(node: PredicateNode): node is LeafNode {
  return 'fact' in node;
}

function asArrayOfPrimitives(value: unknown, op: ComparisonOp): (string | number | boolean)[] {
  if (!Array.isArray(value)) {
    throw new PredicateError(`${op} needs an array value`);
  }
  return value as (string | number | boolean)[];
}

function compare(op: 'gt' | 'gte' | 'lt' | 'lte', left: unknown, right: unknown): Ternary {
  // A size comparison against something that is not a number is not false, it is
  // unanswerable. Returning false here is how a threshold silently passes.
  if (typeof left !== 'number' || typeof right !== 'number') return 'unknown';
  if (Number.isNaN(left) || Number.isNaN(right)) return 'unknown';
  switch (op) {
    case 'gt':
      return left > right;
    case 'gte':
      return left >= right;
    case 'lt':
      return left < right;
    case 'lte':
      return left <= right;
  }
}

function sameValue(left: FactValue, right: unknown): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((entry, index) => entry === right[index]);
  }
  return left === right;
}

function evaluateLeaf(node: LeafNode, facts: Facts): Ternary {
  const present = Object.prototype.hasOwnProperty.call(facts, node.fact);
  const actual = present ? facts[node.fact] : undefined;

  if (!present || actual === undefined || actual === null) {
    // `in` and `not_in` still need their value shape checked, so that an
    // authoring error surfaces even on a response that lacks the fact.
    if (node.op === 'in' || node.op === 'not_in') asArrayOfPrimitives(node.value, node.op);
    return 'unknown';
  }

  switch (node.op) {
    case 'eq':
      return sameValue(actual, node.value);
    case 'neq':
      return !sameValue(actual, node.value);
    case 'in': {
      const allowed = asArrayOfPrimitives(node.value, node.op);
      if (Array.isArray(actual)) return actual.some((entry) => allowed.includes(entry));
      return allowed.includes(actual);
    }
    case 'not_in': {
      const allowed = asArrayOfPrimitives(node.value, node.op);
      if (Array.isArray(actual)) return !actual.some((entry) => allowed.includes(entry));
      return !allowed.includes(actual);
    }
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte':
      return compare(node.op, actual, node.value);
  }
}

/** Evaluates a predicate against a flat fact object. */
export function evaluate(node: PredicateNode, facts: Facts): Ternary {
  if (isLeaf(node)) return evaluateLeaf(node, facts);

  if ('not' in node) {
    const inner = evaluate(node.not, facts);
    return inner === 'unknown' ? 'unknown' : !inner;
  }

  if ('all' in node) {
    let sawUnknown = false;
    for (const child of node.all) {
      const result = evaluate(child, facts);
      if (result === false) return false;
      if (result === 'unknown') sawUnknown = true;
    }
    return sawUnknown ? 'unknown' : true;
  }

  let sawUnknown = false;
  for (const child of node.any) {
    const result = evaluate(child, facts);
    if (result === true) return true;
    if (result === 'unknown') sawUnknown = true;
  }
  return sawUnknown ? 'unknown' : false;
}

/** Every fact key a predicate reads, in first appearance order. */
export function factKeys(node: PredicateNode, into: string[] = []): string[] {
  if (isLeaf(node)) {
    if (!into.includes(node.fact)) into.push(node.fact);
    return into;
  }
  if ('not' in node) return factKeys(node.not, into);
  const children = 'all' in node ? node.all : node.any;
  for (const child of children) factKeys(child, into);
  return into;
}

/** Fact keys a predicate reads that the given facts do not supply. */
export function missingFacts(node: PredicateNode, facts: Facts): string[] {
  return factKeys(node).filter((key) => {
    const value = facts[key];
    return value === undefined || value === null;
  });
}

/**
 * Load time checks. An authoring mistake must fail when the rule is loaded, in
 * front of the person who wrote it, not at evaluation in front of a client.
 */
export function assertAuthorable(node: PredicateNode): PredicateNode {
  if (isLeaf(node)) {
    if (node.op === 'in' || node.op === 'not_in') asArrayOfPrimitives(node.value, node.op);
    if (['gt', 'gte', 'lt', 'lte'].includes(node.op) && typeof node.value !== 'number') {
      throw new PredicateError(`${node.op} needs a number value, on fact ${node.fact}`);
    }
    if ((node.op === 'eq' || node.op === 'neq') && node.value === undefined) {
      throw new PredicateError(`${node.op} needs a value, on fact ${node.fact}`);
    }
    return node;
  }
  if ('not' in node) {
    assertAuthorable(node.not);
    return node;
  }
  const children = 'all' in node ? node.all : node.any;
  if (children.length === 0) {
    throw new PredicateError('an empty all or any is almost always an authoring mistake');
  }
  for (const child of children) assertAuthorable(child);
  return node;
}

export function parsePredicate(input: unknown): PredicateNode {
  const parsed = predicateSchema.safeParse(input);
  if (!parsed.success) {
    throw new PredicateError(`invalid predicate: ${parsed.error.issues[0]?.message}`);
  }
  return assertAuthorable(parsed.data);
}
