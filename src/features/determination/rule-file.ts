import { z } from 'zod';
import {
  CONFIDENCE_LEVELS,
  RULE_TYPES,
  type Confidence,
  type Rule,
  type RuleEffect,
  type RuleType,
} from './engine';
import { isKnownFact, NON_THRESHOLD_FACTS, STREAM_CODES, VERDICTS } from './facts';
import { factKeys, parsePredicate, PredicateError } from './predicate';

/**
 * The seed rule file format, and every check that stands between a spreadsheet
 * and a client facing verdict.
 *
 * A rule with no citation does not load. Not a warning, not a default, not a
 * placeholder: the loader throws and the seed run fails.
 */

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dates are ISO, YYYY-MM-DD');

const placeholderPattern = /todo|tbd|xxx|placeholder|fixme|n\/a/i;

const citedString = (field: string) =>
  z
    .string()
    .trim()
    .min(1, `${field} is required`)
    .refine((value) => !placeholderPattern.test(value), {
      message: `${field} still holds a placeholder. A rule loads with a real citation or not at all.`,
    });

const effectSchema = z.object({
  verdict: z.enum(VERDICTS).optional(),
  obligated_party: z.string().trim().min(1).max(120).optional(),
  registration_required: z.boolean().optional(),
  ar_required: z.boolean().optional(),
  ar_basis: z.string().trim().min(1).max(400).optional(),
  threshold_result: z.record(z.string(), z.unknown()).optional(),
  deadline_hint: z.string().trim().min(1).max(200).optional(),
  next_review: isoDate.optional(),
});

const ruleFileEntrySchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{3,64}$/, 'key is lower case letters, digits and hyphens'),
  version: z.number().int().positive(),
  market_code: z
    .string()
    .trim()
    .regex(/^[A-Z]{2}(-[A-Z0-9]{2,10})?$/, 'market code looks like DE, GB or US-CA'),
  stream_code: z.enum(STREAM_CODES),
  rule_type: z.enum(RULE_TYPES),
  logic: z.unknown(),
  effect: effectSchema,
  legal_ref: citedString('legal_ref'),
  source_url: citedString('source_url').refine((value) => /^https?:\/\/\S+$/.test(value), {
    message: 'source_url must be a real http or https link',
  }),
  verified_on: isoDate,
  effective_from: isoDate.nullish(),
  effective_to: isoDate.nullish(),
  confidence: z.enum(CONFIDENCE_LEVELS),
});

export const ruleFileSchema = z.object({
  /** Free text, for the human who authored the file. */
  note: z.string().max(400).optional(),
  rules: z.array(ruleFileEntrySchema).min(1),
});

export class RuleFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleFileError';
  }
}

type Entry = z.infer<typeof ruleFileEntrySchema>;

const EFFECT_FIELDS_BY_TYPE: Record<RuleType, (keyof RuleEffect)[]> = {
  producer_test: ['verdict', 'obligatedParty', 'deadlineHint', 'nextReview'],
  data_duty: ['verdict', 'obligatedParty', 'deadlineHint', 'nextReview'],
  registration: ['registrationRequired', 'deadlineHint', 'nextReview'],
  ar_requirement: ['arRequired', 'arBasis', 'deadlineHint', 'nextReview'],
  threshold: ['thresholdResult', 'deadlineHint', 'nextReview'],
};

function toEffect(entry: Entry): RuleEffect {
  const effect: RuleEffect = {};
  if (entry.effect.verdict) effect.verdict = entry.effect.verdict;
  if (entry.effect.obligated_party) effect.obligatedParty = entry.effect.obligated_party;
  if (entry.effect.registration_required !== undefined) {
    effect.registrationRequired = entry.effect.registration_required;
  }
  if (entry.effect.ar_required !== undefined) effect.arRequired = entry.effect.ar_required;
  if (entry.effect.ar_basis) effect.arBasis = entry.effect.ar_basis;
  if (entry.effect.threshold_result) effect.thresholdResult = entry.effect.threshold_result;
  if (entry.effect.deadline_hint) effect.deadlineHint = entry.effect.deadline_hint;
  if (entry.effect.next_review) effect.nextReview = entry.effect.next_review;
  return effect;
}

function checkEffect(entry: Entry, effect: RuleEffect): void {
  const allowed = EFFECT_FIELDS_BY_TYPE[entry.rule_type];
  for (const field of Object.keys(effect) as (keyof RuleEffect)[]) {
    if (!allowed.includes(field)) {
      throw new RuleFileError(`rule ${entry.key}: a ${entry.rule_type} rule may not set ${field}`);
    }
  }

  if (entry.rule_type === 'producer_test' && !effect.verdict) {
    throw new RuleFileError(`rule ${entry.key}: a producer_test must state a verdict`);
  }
  if (entry.rule_type === 'data_duty') {
    if (effect.verdict !== 'B' && effect.verdict !== 'C') {
      throw new RuleFileError(`rule ${entry.key}: a data_duty verdict is B or C`);
    }
  }
  if (effect.verdict === 'D') {
    throw new RuleFileError(
      `rule ${entry.key}: D is what the engine returns when rules conflict or run out. No rule may assert it.`,
    );
  }
  if (effect.verdict === 'A' && effect.obligatedParty) {
    throw new RuleFileError(
      `rule ${entry.key}: verdict A means the exporter is the producer, so obligated_party says nothing`,
    );
  }
  if (entry.rule_type === 'registration' && effect.registrationRequired === undefined) {
    throw new RuleFileError(`rule ${entry.key}: a registration rule must say true or false`);
  }
  if (entry.rule_type === 'ar_requirement' && effect.arRequired === undefined) {
    throw new RuleFileError(`rule ${entry.key}: an ar_requirement rule must say true or false`);
  }
  if (entry.rule_type === 'threshold' && !effect.thresholdResult) {
    throw new RuleFileError(`rule ${entry.key}: a threshold rule must record a threshold_result`);
  }
}

export type ParseOptions = {
  /** ISO date used to reject a verified_on in the future. */
  today?: string;
};

export function parseRuleFile(input: unknown, options: ParseOptions = {}): Rule[] {
  const parsed = ruleFileSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new RuleFileError(`${issue?.path.join('.') ?? 'file'}: ${issue?.message ?? 'invalid'}`);
  }

  const seen = new Set<string>();
  const rules: Rule[] = [];

  for (const entry of parsed.data.rules) {
    const id = `${entry.key}@${entry.version}`;
    if (seen.has(id)) throw new RuleFileError(`rule ${id} appears twice`);
    seen.add(id);

    let logic;
    try {
      logic = parsePredicate(entry.logic);
    } catch (error: unknown) {
      const detail = error instanceof PredicateError ? error.message : 'invalid predicate';
      throw new RuleFileError(`rule ${entry.key}: ${detail}`);
    }

    const keys = factKeys(logic);
    for (const key of keys) {
      if (!isKnownFact(key)) {
        throw new RuleFileError(
          `rule ${entry.key}: reads ${key}, which is not in the fact dictionary. See docs/facts.md.`,
        );
      }
    }

    if (entry.rule_type === 'threshold') {
      const banned = keys.filter((key) => NON_THRESHOLD_FACTS.includes(key));
      if (banned.length > 0) {
        throw new RuleFileError(
          `rule ${entry.key}: a threshold may not be tested against ${banned.join(', ')}, which is a triage band and not a measurement`,
        );
      }
    }

    if (options.today && entry.verified_on > options.today) {
      throw new RuleFileError(`rule ${entry.key}: verified_on is in the future`);
    }
    if (entry.effective_to && entry.effective_from && entry.effective_to < entry.effective_from) {
      throw new RuleFileError(`rule ${entry.key}: effective_to is before effective_from`);
    }

    const effect = toEffect(entry);
    checkEffect(entry, effect);

    rules.push({
      id,
      key: entry.key,
      version: entry.version,
      marketCode: entry.market_code,
      streamCode: entry.stream_code,
      ruleType: entry.rule_type,
      logic,
      effect,
      legalRef: entry.legal_ref,
      sourceUrl: entry.source_url,
      verifiedOn: entry.verified_on,
      effectiveFrom: entry.effective_from ?? null,
      effectiveTo: entry.effective_to ?? null,
      confidence: entry.confidence as Confidence,
    });
  }

  return rules;
}
