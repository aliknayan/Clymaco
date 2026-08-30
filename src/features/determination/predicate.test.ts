import { describe, expect, it } from 'vitest';
import {
  assertAuthorable,
  evaluate,
  factKeys,
  missingFacts,
  parsePredicate,
  PredicateError,
  type Facts,
  type PredicateNode,
} from './predicate';

const facts: Facts = {
  'scope.market': 'DE',
  'scope.channel': 'IMPORTER_OF_RECORD',
  'org.established_in_market': false,
  'volume.tonnes': 12,
  'packaging.materials': ['PAPER_BOARD', 'PLASTIC_FILM'],
  'org.registrations': null,
};

describe('leaf comparison', () => {
  it('compares equality on scalars', () => {
    expect(evaluate({ fact: 'scope.market', op: 'eq', value: 'DE' }, facts)).toBe(true);
    expect(evaluate({ fact: 'scope.market', op: 'eq', value: 'FR' }, facts)).toBe(false);
    expect(evaluate({ fact: 'scope.market', op: 'neq', value: 'FR' }, facts)).toBe(true);
  });

  it('distinguishes false from missing', () => {
    expect(evaluate({ fact: 'org.established_in_market', op: 'eq', value: false }, facts)).toBe(
      true,
    );
    expect(evaluate({ fact: 'org.not_supplied', op: 'eq', value: false }, facts)).toBe('unknown');
  });

  it('treats an explicit null as unknown, not as a value', () => {
    expect(evaluate({ fact: 'org.registrations', op: 'eq', value: null }, facts)).toBe('unknown');
  });

  it('matches membership, and matches an array fact against any allowed value', () => {
    expect(evaluate({ fact: 'scope.market', op: 'in', value: ['DE', 'FR'] }, facts)).toBe(true);
    expect(evaluate({ fact: 'scope.market', op: 'not_in', value: ['FR'] }, facts)).toBe(true);
    expect(
      evaluate({ fact: 'packaging.materials', op: 'in', value: ['PLASTIC_FILM'] }, facts),
    ).toBe(true);
    expect(evaluate({ fact: 'packaging.materials', op: 'in', value: ['GLASS'] }, facts)).toBe(
      false,
    );
  });

  it('compares sizes only between numbers', () => {
    expect(evaluate({ fact: 'volume.tonnes', op: 'gt', value: 10 }, facts)).toBe(true);
    expect(evaluate({ fact: 'volume.tonnes', op: 'lte', value: 10 }, facts)).toBe(false);
    expect(evaluate({ fact: 'scope.market', op: 'gt', value: 10 }, facts)).toBe('unknown');
    expect(evaluate({ fact: 'volume.not_measured', op: 'gt', value: 10 }, facts)).toBe('unknown');
  });

  it('refuses a membership test whose value is not an array', () => {
    expect(() => evaluate({ fact: 'scope.market', op: 'in', value: 'DE' }, facts)).toThrow(
      PredicateError,
    );
  });
});

describe('unknown propagation', () => {
  const known: PredicateNode = { fact: 'scope.market', op: 'eq', value: 'DE' };
  const falsy: PredicateNode = { fact: 'scope.market', op: 'eq', value: 'FR' };
  const unknown: PredicateNode = { fact: 'org.absent', op: 'eq', value: 'x' };

  it('lets a false member settle an all, and an unknown member spoil it', () => {
    expect(evaluate({ all: [known, falsy, unknown] }, facts)).toBe(false);
    expect(evaluate({ all: [known, unknown] }, facts)).toBe('unknown');
    expect(evaluate({ all: [known, known] }, facts)).toBe(true);
  });

  it('lets a true member settle an any, and an unknown member spoil it', () => {
    expect(evaluate({ any: [falsy, known, unknown] }, facts)).toBe(true);
    expect(evaluate({ any: [falsy, unknown] }, facts)).toBe('unknown');
    expect(evaluate({ any: [falsy, falsy] }, facts)).toBe(false);
  });

  it('cannot turn an unknown into a decision by negating it', () => {
    expect(evaluate({ not: unknown }, facts)).toBe('unknown');
    expect(evaluate({ not: known }, facts)).toBe(false);
    expect(evaluate({ not: falsy }, facts)).toBe(true);
  });

  it('never lets a missing fact read as a negative answer', () => {
    // The failure this guards against: a rule saying "obligated unless
    // established locally" firing for everyone whose establishment is unknown.
    const rule: PredicateNode = {
      all: [
        { fact: 'scope.channel', op: 'eq', value: 'IMPORTER_OF_RECORD' },
        { not: { fact: 'org.establishment_unspecified', op: 'eq', value: true } },
      ],
    };
    expect(evaluate(rule, facts)).toBe('unknown');
  });
});

describe('fact reporting', () => {
  const rule: PredicateNode = {
    all: [
      { fact: 'scope.channel', op: 'eq', value: 'DISTRIBUTOR' },
      {
        any: [
          { fact: 'volume.tonnes', op: 'gt', value: 1 },
          { fact: 'org.absent', op: 'eq', value: 1 },
        ],
      },
    ],
  };

  it('lists every fact a rule reads, once, in order', () => {
    expect(factKeys(rule)).toEqual(['scope.channel', 'volume.tonnes', 'org.absent']);
  });

  it('names the facts a rule wanted and did not get', () => {
    expect(missingFacts(rule, facts)).toEqual(['org.absent']);
  });
});

describe('authoring checks', () => {
  it('refuses an empty all or any', () => {
    expect(() => assertAuthorable({ all: [] })).toThrow(PredicateError);
    expect(() => assertAuthorable({ any: [] })).toThrow(PredicateError);
  });

  it('refuses a size comparison against a non number', () => {
    expect(() => assertAuthorable({ fact: 'a', op: 'gt', value: 'ten' })).toThrow(PredicateError);
  });

  it('refuses a membership test against a scalar', () => {
    expect(() => assertAuthorable({ fact: 'a', op: 'in', value: 'DE' })).toThrow(PredicateError);
  });

  it('parses a well formed predicate', () => {
    const parsed = parsePredicate({
      all: [
        { fact: 'scope.market', op: 'in', value: ['DE'] },
        { not: { fact: 'x', op: 'eq', value: 1 } },
      ],
    });
    expect(evaluate(parsed, { 'scope.market': 'DE', x: 2 })).toBe(true);
  });

  it('rejects a predicate that is not a predicate', () => {
    expect(() => parsePredicate({ nonsense: true })).toThrow(PredicateError);
    expect(() => parsePredicate('DE')).toThrow(PredicateError);
  });
});
