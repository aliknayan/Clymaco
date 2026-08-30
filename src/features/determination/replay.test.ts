import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeTestDb, type TestDb } from '@/test/db';
import { extractFactsFromDiagnostic } from './extract';
import { runDetermination, type Rule } from './engine';
import {
  insertRules,
  loadActiveRules,
  loadDeterminationForReplay,
  loadRuleset,
  publishRuleset,
  saveDetermination,
} from './persist';
import { computeRulesetVersion } from './ruleset';
import { obligations } from './schema';
import type { Answers } from '@/features/diagnostic/types';

const TODAY = '2026-08-30';

const answers: Answers = {
  country: 'IN',
  role: 'MANUFACTURER_EXPORTER',
  markets: ['XX'],
  'channel@XX': 'DIRECT_TO_CONSUMER',
  'brand_on_pack@XX': 'OURS',
  'volume_band@XX': '1_to_5_containers',
  'goods@XX': ['PACKAGED_GOODS'],
  'sold_to_consumers@XX': 'CONSUMERS',
  materials: ['PAPER_BOARD'],
};

const fixtures: Rule[] = [
  {
    id: 'xx-direct-a@1',
    key: 'xx-direct-a',
    version: 1,
    marketCode: 'XX',
    streamCode: 'PKG_HOUSEHOLD',
    ruleType: 'producer_test',
    logic: { fact: 'scope.channel', op: 'eq', value: 'DIRECT_TO_CONSUMER' },
    effect: { verdict: 'A' },
    legalRef: 'Example provision 1',
    sourceUrl: 'https://example.invalid/one',
    verifiedOn: '2026-08-01',
    effectiveFrom: null,
    effectiveTo: null,
    confidence: 'high',
  },
  {
    id: 'xx-direct-registration@1',
    key: 'xx-direct-registration',
    version: 1,
    marketCode: 'XX',
    streamCode: 'PKG_HOUSEHOLD',
    ruleType: 'registration',
    logic: { fact: 'scope.channel', op: 'eq', value: 'DIRECT_TO_CONSUMER' },
    effect: { registrationRequired: true },
    legalRef: 'Example provision 2',
    sourceUrl: 'https://example.invalid/two',
    verifiedOn: '2026-08-01',
    effectiveFrom: null,
    effectiveTo: null,
    confidence: 'medium',
  },
];

let harness: TestDb;
let determinationId: string;
let rulesetVersion: string;

beforeAll(async () => {
  harness = await makeTestDb();
  await insertRules(fixtures, harness.db);
  rulesetVersion = await publishRuleset(fixtures, { note: 'test fixtures' }, harness.db);

  const bundle = extractFactsFromDiagnostic(answers, TODAY);
  const result = runDetermination(bundle, fixtures);
  determinationId = await saveDetermination(
    { source: 'diagnostic', bundle, rulesetVersion, result },
    harness.db,
  );
});

afterAll(async () => {
  await harness.close();
});

describe('the stored determination', () => {
  it('records the ruleset version it used', () => {
    expect(rulesetVersion).toBe(computeRulesetVersion(fixtures));
    expect(rulesetVersion).toMatch(/^rs_[0-9a-f]{16}$/);
  });

  it('writes one obligation row per scope, with its basis', async () => {
    const rows = await harness.db
      .select()
      .from(obligations)
      .where(eq(obligations.determinationId, determinationId));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.verdict).toBe('A');
    expect(rows[0]?.registrationRequired).toBe(true);
    expect(rows[0]?.sourceUrl).toBe('https://example.invalid/one');
    expect(rows[0]?.firedRuleIds).toEqual(['xx-direct-a@1', 'xx-direct-registration@1']);
    expect(rows[0]?.staleBasis).toBe(false);
  });
});

describe('replaying a determination', () => {
  it('reproduces the obligations exactly from the stored snapshot and ruleset', async () => {
    const replay = await loadDeterminationForReplay(determinationId, harness.db);
    const rerun = runDetermination(replay.bundle, replay.rules);
    const original = runDetermination(extractFactsFromDiagnostic(answers, TODAY), fixtures);
    expect(JSON.stringify(rerun)).toBe(JSON.stringify(original));
  });

  it('replays against the rules of that version, not against the pack as it stands now', async () => {
    // A later rule arrives, and a new ruleset is published around it.
    const later: Rule = {
      ...fixtures[0]!,
      id: 'xx-direct-a@2',
      key: 'xx-direct-a',
      version: 2,
      effect: { verdict: 'C', obligatedParty: 'The marketplace' },
      legalRef: 'Example provision 1, as amended',
      sourceUrl: 'https://example.invalid/one-amended',
    };
    await insertRules([later], harness.db);
    const newer = await publishRuleset([...fixtures, later], {}, harness.db);
    expect(newer).not.toBe(rulesetVersion);

    const replay = await loadDeterminationForReplay(determinationId, harness.db);
    expect(replay.rulesetVersion).toBe(rulesetVersion);
    expect(replay.rules.map((rule) => rule.id)).toEqual([
      'xx-direct-a@1',
      'xx-direct-registration@1',
    ]);
    expect(runDetermination(replay.bundle, replay.rules).obligations[0]?.verdict).toBe('A');

    // Whereas the current pack now contests the same facts.
    const current = await loadRuleset(newer, harness.db);
    expect(runDetermination(replay.bundle, current).obligations[0]?.verdict).toBe('D');
  });

  it('sees every rule that has not been superseded as active', async () => {
    const active = await loadActiveRules(harness.db);
    expect(active.map((rule) => rule.id)).toEqual([
      'xx-direct-a@1',
      'xx-direct-a@2',
      'xx-direct-registration@1',
    ]);
  });
});
