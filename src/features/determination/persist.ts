/**
 * @cross-org Rules and rulesets are law, not client data, so they are global
 * and read without an org scope. Determinations carry their own org_id, which is
 * null while a diagnostic is still anonymous.
 */
import { eq, inArray } from 'drizzle-orm';
import { db as defaultDb, type Db } from '@/lib/db';
import type { FactBundle } from './extract';
import type { DeterminationResult, Rule } from './engine';
import { parsePredicate } from './predicate';
import { computeRulesetVersion, ruleIdsOf } from './ruleset';
import { determinations, obligations, rules, rulesets } from './schema';
import type { RuleRow } from './schema';
import type { StreamCode } from './facts';

function toRule(row: RuleRow): Rule {
  return {
    id: row.id,
    key: row.key,
    version: row.version,
    marketCode: row.marketCode,
    streamCode: row.streamCode as StreamCode,
    ruleType: row.ruleType,
    logic: parsePredicate(row.logic),
    effect: (row.effect ?? {}) as Rule['effect'],
    legalRef: row.legalRef,
    sourceUrl: row.sourceUrl,
    verifiedOn: row.verifiedOn,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
    confidence: row.confidence,
  };
}

/** Every rule that has not been superseded. */
export async function loadActiveRules(database: Db = defaultDb): Promise<Rule[]> {
  const rows = await database.select().from(rules);
  return rows
    .filter((row) => row.supersededBy === null)
    .map(toRule)
    .sort((left, right) => left.id.localeCompare(right.id));
}

/** The exact rules a stored ruleset version names. */
export async function loadRuleset(version: string, database: Db = defaultDb): Promise<Rule[]> {
  const found = await database
    .select()
    .from(rulesets)
    .where(eq(rulesets.version, version))
    .limit(1);
  const ids = found[0]?.ruleIds;
  if (!Array.isArray(ids)) throw new Error(`no ruleset ${version}`);
  if (ids.length === 0) return [];

  const rows = await database
    .select()
    .from(rules)
    .where(inArray(rules.id, ids as string[]));
  return rows.map(toRule).sort((left, right) => left.id.localeCompare(right.id));
}

/** Publishes a ruleset if this exact set of rules has not been published before. */
export async function publishRuleset(
  ruleList: Rule[],
  options: { note?: string; publishedBy?: string } = {},
  database: Db = defaultDb,
): Promise<string> {
  const version = computeRulesetVersion(ruleList);
  await database
    .insert(rulesets)
    .values({
      version,
      ruleIds: ruleIdsOf(ruleList),
      note: options.note ?? null,
      publishedBy: options.publishedBy ?? null,
    })
    .onConflictDoNothing();
  return version;
}

export type SaveDeterminationInput = {
  orgId?: string | null;
  source: 'diagnostic' | 'profile';
  diagnosticResponseId?: string | null;
  bundle: FactBundle;
  rulesetVersion: string;
  result: DeterminationResult;
  runBy?: string | null;
};

export async function saveDetermination(
  input: SaveDeterminationInput,
  database: Db = defaultDb,
): Promise<string> {
  const inserted = await database
    .insert(determinations)
    .values({
      orgId: input.orgId ?? null,
      source: input.source,
      diagnosticResponseId: input.diagnosticResponseId ?? null,
      inputSnapshot: input.bundle,
      rulesetVersion: input.rulesetVersion,
      evaluatedOn: input.bundle.evaluatedOn,
      runBy: input.runBy ?? null,
    })
    .returning({ id: determinations.id });

  const determinationId = inserted[0]?.id;
  if (!determinationId) throw new Error('determination did not save');

  if (input.result.obligations.length > 0) {
    await database.insert(obligations).values(
      input.result.obligations.map((obligation) => ({
        determinationId,
        marketCode: obligation.marketCode,
        streamCode: obligation.streamCode,
        channelRef: obligation.channelRef,
        verdict: obligation.verdict,
        legalBasis: obligation.legalBasis,
        sourceUrl: obligation.sourceUrl,
        verifiedOn: obligation.verifiedOn,
        confidence: obligation.confidence,
        obligatedParty: obligation.obligatedParty,
        registrationRequired: obligation.registrationRequired,
        arRequired: obligation.arRequired,
        arBasis: obligation.arBasis,
        thresholdResult: obligation.thresholdResult,
        deadlineHint: obligation.deadlineHint,
        nextReview: obligation.nextReview,
        openItems: obligation.openItems,
        firedRuleIds: obligation.firedRuleIds,
        staleBasis: obligation.staleBasis,
      })),
    );
  }

  return determinationId;
}

/** The stored snapshot and ruleset, ready to be replayed. */
export async function loadDeterminationForReplay(
  determinationId: string,
  database: Db = defaultDb,
): Promise<{ bundle: FactBundle; rules: Rule[]; rulesetVersion: string }> {
  const found = await database
    .select()
    .from(determinations)
    .where(eq(determinations.id, determinationId))
    .limit(1);
  const row = found[0];
  if (!row) throw new Error(`no determination ${determinationId}`);

  return {
    bundle: row.inputSnapshot as FactBundle,
    rules: await loadRuleset(row.rulesetVersion, database),
    rulesetVersion: row.rulesetVersion,
  };
}

export async function insertRules(ruleList: Rule[], database: Db = defaultDb): Promise<number> {
  if (ruleList.length === 0) return 0;
  const inserted = await database
    .insert(rules)
    .values(
      ruleList.map((rule) => ({
        id: rule.id,
        key: rule.key,
        version: rule.version,
        marketCode: rule.marketCode,
        streamCode: rule.streamCode,
        ruleType: rule.ruleType,
        logic: rule.logic,
        effect: rule.effect,
        legalRef: rule.legalRef,
        sourceUrl: rule.sourceUrl,
        verifiedOn: rule.verifiedOn,
        effectiveFrom: rule.effectiveFrom,
        effectiveTo: rule.effectiveTo,
        confidence: rule.confidence,
      })),
    )
    .onConflictDoNothing()
    .returning({ id: rules.id });
  return inserted.length;
}
