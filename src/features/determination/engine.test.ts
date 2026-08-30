import { describe, expect, it } from 'vitest';
import { runDetermination, type Rule } from './engine';
import type { FactBundle } from './extract';

const TODAY = '2026-08-30';

function rule(overrides: Partial<Rule> & Pick<Rule, 'key'>): Rule {
  const version = overrides.version ?? 1;
  return {
    id: `${overrides.key}@${version}`,
    version,
    marketCode: 'XX-EXAMPLE',
    streamCode: 'PKG_HOUSEHOLD',
    ruleType: 'producer_test',
    logic: { fact: 'scope.channel', op: 'eq', value: 'DIRECT_TO_CONSUMER' },
    effect: { verdict: 'A' },
    legalRef: 'Example provision 1',
    sourceUrl: 'https://example.invalid/source',
    verifiedOn: '2026-08-01',
    effectiveFrom: null,
    effectiveTo: null,
    confidence: 'high',
    ...overrides,
  };
}

function bundle(facts: Record<string, string | number | boolean | string[] | null>): FactBundle {
  return {
    evaluatedOn: TODAY,
    scopes: [
      {
        marketCode: 'XX-EXAMPLE',
        streamCode: 'PKG_HOUSEHOLD',
        channelCode: 'DIRECT_TO_CONSUMER',
        facts: { 'scope.market': 'XX-EXAMPLE', 'scope.stream': 'PKG_HOUSEHOLD', ...facts },
        openItems: [],
      },
    ],
  };
}

const direct = bundle({ 'scope.channel': 'DIRECT_TO_CONSUMER' });

describe('a single rule firing', () => {
  it('carries the verdict, the citation and the verification date onto the row', () => {
    const { obligations } = runDetermination(direct, [rule({ key: 'a-rule' })]);
    const row = obligations[0];
    expect(row?.verdict).toBe('A');
    expect(row?.legalBasis).toBe('Example provision 1');
    expect(row?.sourceUrl).toBe('https://example.invalid/source');
    expect(row?.verifiedOn).toBe('2026-08-01');
    expect(row?.firedRuleIds).toEqual(['a-rule@1']);
    expect(row?.staleBasis).toBe(false);
  });

  it('leaves a rule that does not match unfired', () => {
    const { obligations } = runDetermination(bundle({ 'scope.channel': 'IMPORTER_OF_RECORD' }), [
      rule({ key: 'a-rule' }),
    ]);
    expect(obligations[0]?.firedRuleIds).toEqual([]);
    expect(obligations[0]?.verdict).toBe('D');
  });
});

describe('when the rule pack cannot answer', () => {
  it('returns D and says the gap is in the pack, not in the client', () => {
    const { obligations } = runDetermination(direct, []);
    expect(obligations[0]?.verdict).toBe('D');
    expect(obligations[0]?.openItems.join(' ')).toContain('gap in the rule pack');
  });

  it('returns D and names the missing facts when a rule cannot be decided', () => {
    const needsProfile = rule({
      key: 'needs-establishment',
      logic: {
        all: [
          { fact: 'scope.channel', op: 'eq', value: 'DIRECT_TO_CONSUMER' },
          { fact: 'org.established_in_market', op: 'eq', value: false },
        ],
      },
    });
    const { obligations } = runDetermination(direct, [needsProfile]);
    expect(obligations[0]?.verdict).toBe('D');
    expect(obligations[0]?.openItems.join(' ')).toContain('org.established_in_market');
    expect(obligations[0]?.firedRuleIds).toEqual([]);
  });
});

describe('conflict', () => {
  it('returns D, records both rules, and never picks a side', () => {
    const rules = [
      rule({ key: 'says-a', effect: { verdict: 'A' } }),
      rule({ key: 'says-c', effect: { verdict: 'C', obligatedParty: 'The importer' } }),
    ];
    const { obligations } = runDetermination(direct, rules);
    const row = obligations[0];
    expect(row?.verdict).toBe('D');
    expect(row?.firedRuleIds).toEqual(['says-a@1', 'says-c@1']);
    expect(row?.openItems.join(' ')).toContain('Rules disagree');
    expect(row?.legalBasis).toBeNull();
  });

  it('refuses to answer registration when two rules disagree about it', () => {
    const rules = [
      rule({ key: 'verdict', effect: { verdict: 'A' } }),
      rule({ key: 'reg-yes', ruleType: 'registration', effect: { registrationRequired: true } }),
      rule({ key: 'reg-no', ruleType: 'registration', effect: { registrationRequired: false } }),
    ];
    const { obligations } = runDetermination(direct, rules);
    expect(obligations[0]?.registrationRequired).toBeNull();
    expect(obligations[0]?.openItems.join(' ')).toContain('disagree about registration');
  });

  it('notes duplicate coverage when two rules reach the same answer', () => {
    const rules = [
      rule({ key: 'says-a-once', effect: { verdict: 'A' } }),
      rule({ key: 'says-a-twice', effect: { verdict: 'A' } }),
    ];
    const { obligations } = runDetermination(direct, rules);
    expect(obligations[0]?.verdict).toBe('A');
    expect(obligations[0]?.openItems.join(' ')).toContain('More than one rule');
  });
});

describe('effect fields', () => {
  it('collects registration, representative and threshold results from the rules that fired', () => {
    const rules = [
      rule({ key: 'producer', effect: { verdict: 'A' } }),
      rule({ key: 'reg', ruleType: 'registration', effect: { registrationRequired: true } }),
      rule({
        key: 'ar',
        ruleType: 'ar_requirement',
        effect: { arRequired: true, arBasis: 'Example basis' },
      }),
      rule({
        key: 'threshold',
        ruleType: 'threshold',
        effect: { thresholdResult: { crossed: true, measure: 'tonnes' } },
      }),
    ];
    const { obligations } = runDetermination(direct, rules);
    const row = obligations[0];
    expect(row?.registrationRequired).toBe(true);
    expect(row?.arRequired).toBe(true);
    expect(row?.arBasis).toBe('Example basis');
    expect(row?.thresholdResult).toEqual({ crossed: true, measure: 'tonnes' });
  });

  it('asks who does carry the duty when a B or C rule does not say', () => {
    const { obligations } = runDetermination(direct, [
      rule({ key: 'not-you', effect: { verdict: 'C' } }),
    ]);
    expect(obligations[0]?.openItems.join(' ')).toContain('does not name who');
  });

  it('reports the lowest confidence of everything that fired', () => {
    const rules = [
      rule({ key: 'producer', confidence: 'high' }),
      rule({
        key: 'reg',
        ruleType: 'registration',
        confidence: 'low',
        effect: { registrationRequired: true },
      }),
    ];
    expect(runDetermination(direct, rules).obligations[0]?.confidence).toBe('low');
  });
});

describe('effective windows', () => {
  it('ignores a rule that is not yet in force', () => {
    const future = rule({ key: 'future', effectiveFrom: '2027-01-01' });
    expect(runDetermination(direct, [future]).obligations[0]?.firedRuleIds).toEqual([]);
  });

  it('ignores a rule that has lapsed', () => {
    const lapsed = rule({ key: 'lapsed', effectiveTo: '2026-01-01' });
    expect(runDetermination(direct, [lapsed]).obligations[0]?.firedRuleIds).toEqual([]);
  });

  it('applies a rule inside its window', () => {
    const current = rule({
      key: 'current',
      effectiveFrom: '2026-01-01',
      effectiveTo: '2027-01-01',
    });
    expect(runDetermination(direct, [current]).obligations[0]?.verdict).toBe('A');
  });
});

describe('staleness', () => {
  it('flags a row whose basis was verified more than 180 days ago', () => {
    const old = rule({ key: 'old', verifiedOn: '2025-01-01' });
    const row = runDetermination(direct, [old]).obligations[0];
    expect(row?.staleBasis).toBe(true);
    expect(row?.openItems.join(' ')).toContain('Re-verify');
  });

  it('does not flag a row verified inside the window', () => {
    const fresh = rule({ key: 'fresh', verifiedOn: '2026-06-01' });
    expect(runDetermination(direct, [fresh]).obligations[0]?.staleBasis).toBe(false);
  });

  it('measures staleness against the evaluation date, not the wall clock', () => {
    const asOf: FactBundle = { ...direct, evaluatedOn: '2025-03-01' };
    const rules = [rule({ key: 'r', verifiedOn: '2025-02-01' })];
    expect(runDetermination(asOf, rules).obligations[0]?.staleBasis).toBe(false);
    expect(runDetermination(direct, rules).obligations[0]?.staleBasis).toBe(true);
  });
});

describe('determinism', () => {
  const rules = [
    rule({ key: 'b-rule', effect: { verdict: 'C', obligatedParty: 'The importer' } }),
    rule({ key: 'a-rule', ruleType: 'registration', effect: { registrationRequired: false } }),
    rule({ key: 'c-rule', ruleType: 'ar_requirement', effect: { arRequired: false } }),
  ];

  it('produces byte identical output for the same facts and rules', () => {
    const first = runDetermination(direct, rules);
    const second = runDetermination(direct, rules);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it('does not depend on the order the rules arrive in', () => {
    const forwards = runDetermination(direct, rules);
    const backwards = runDetermination(direct, [...rules].reverse());
    expect(JSON.stringify(backwards)).toBe(JSON.stringify(forwards));
  });

  it('keeps obligations in the order the scopes were given', () => {
    const two: FactBundle = {
      evaluatedOn: TODAY,
      scopes: [
        { ...direct.scopes[0]!, marketCode: 'AA-EXAMPLE' },
        { ...direct.scopes[0]!, marketCode: 'ZZ-EXAMPLE' },
      ],
    };
    const { obligations } = runDetermination(two, rules);
    expect(obligations.map((row) => row.marketCode)).toEqual(['AA-EXAMPLE', 'ZZ-EXAMPLE']);
  });
});
