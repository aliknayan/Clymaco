import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseRuleFile, RuleFileError } from './rule-file';

const TODAY = '2026-08-30';

const valid = {
  key: 'xx-example-producer-c',
  version: 1,
  market_code: 'XX-EXAMPLE',
  stream_code: 'PKG_HOUSEHOLD',
  rule_type: 'producer_test',
  logic: { fact: 'scope.channel', op: 'in', value: ['IMPORTER_OF_RECORD'] },
  effect: { verdict: 'C', obligated_party: 'The buyer that imports the goods' },
  legal_ref: 'Example provision, article 1',
  source_url: 'https://example.invalid/provision',
  verified_on: '2026-08-01',
  confidence: 'medium',
};

function load(overrides: Record<string, unknown> = {}) {
  return parseRuleFile({ rules: [{ ...valid, ...overrides }] }, { today: TODAY });
}

describe('a well formed rule', () => {
  it('loads, and keeps its identity as key at version', () => {
    const [rule] = load();
    expect(rule?.id).toBe('xx-example-producer-c@1');
    expect(rule?.effect.verdict).toBe('C');
    expect(rule?.effect.obligatedParty).toBe('The buyer that imports the goods');
    expect(rule?.verifiedOn).toBe('2026-08-01');
  });
});

describe('no rule loads without a citation', () => {
  it('refuses a missing source', () => {
    expect(() => load({ source_url: '' })).toThrow(RuleFileError);
  });

  it('refuses a placeholder source, in every disguise', () => {
    for (const placeholder of ['TODO(operator)', 'TBD', 'n/a', 'xxx', 'placeholder']) {
      expect(() => load({ source_url: placeholder })).toThrow(RuleFileError);
      expect(() => load({ legal_ref: placeholder })).toThrow(RuleFileError);
    }
  });

  it('refuses a source that is not a link', () => {
    expect(() => load({ source_url: 'the official gazette, page 4' })).toThrow(RuleFileError);
  });

  it('refuses a missing or future verification date', () => {
    expect(() => load({ verified_on: undefined })).toThrow(RuleFileError);
    expect(() => load({ verified_on: '2027-01-01' })).toThrow(RuleFileError);
  });

  it('refuses the shipped format example, because its citations are placeholders', () => {
    const example: unknown = JSON.parse(
      readFileSync(new URL('../../../seed/rules/_format-example.json', import.meta.url), 'utf8'),
    );
    expect(() => parseRuleFile(example, { today: TODAY })).toThrow(RuleFileError);
  });
});

describe('the fact dictionary is the vocabulary', () => {
  it('refuses a rule that reads a fact nobody defined', () => {
    expect(() => load({ logic: { fact: 'scope.chanel', op: 'eq', value: 'DISTRIBUTOR' } })).toThrow(
      /fact dictionary/,
    );
  });

  it('refuses a threshold tested against a triage band', () => {
    expect(() =>
      load({
        rule_type: 'threshold',
        logic: { fact: 'volume.band', op: 'eq', value: 'gt_20_containers' },
        effect: { threshold_result: { crossed: true } },
      }),
    ).toThrow(/triage band/);
  });

  it('accepts a threshold tested against measured tonnage', () => {
    const [rule] = load({
      rule_type: 'threshold',
      logic: { fact: 'volume.tonnes', op: 'gte', value: 25 },
      effect: { threshold_result: { crossed: true, measure: 'tonnes' } },
    });
    expect(rule?.ruleType).toBe('threshold');
  });
});

describe('effects must match the rule type', () => {
  it('refuses an authored D', () => {
    expect(() => load({ effect: { verdict: 'D' } })).toThrow(/D is what the engine returns/);
  });

  it('refuses a data duty that claims obligation', () => {
    expect(() => load({ rule_type: 'data_duty', effect: { verdict: 'A' } })).toThrow(
      /data_duty verdict is B or C/,
    );
  });

  it('refuses a producer test with no verdict', () => {
    expect(() => load({ effect: { obligated_party: 'Somebody' } })).toThrow(/must state a verdict/);
  });

  it('refuses a registration rule that sets a verdict', () => {
    expect(() =>
      load({ rule_type: 'registration', effect: { verdict: 'A', registration_required: true } }),
    ).toThrow(/may not set verdict/);
  });

  it('refuses naming another obligated party while saying the exporter is obligated', () => {
    expect(() => load({ effect: { verdict: 'A', obligated_party: 'The importer' } })).toThrow(
      /says nothing/,
    );
  });
});

describe('predicate authoring', () => {
  it('refuses a membership test against a scalar', () => {
    expect(() =>
      load({ logic: { fact: 'scope.channel', op: 'in', value: 'DISTRIBUTOR' } }),
    ).toThrow(RuleFileError);
  });

  it('refuses an empty branch', () => {
    expect(() => load({ logic: { all: [] } })).toThrow(RuleFileError);
  });

  it('refuses the same key and version twice in one file', () => {
    expect(() => parseRuleFile({ rules: [valid, valid] }, { today: TODAY })).toThrow(/twice/);
  });

  it('refuses an effective window that runs backwards', () => {
    expect(() => load({ effective_from: '2027-01-01', effective_to: '2026-01-01' })).toThrow(
      /before effective_from/,
    );
  });
});
