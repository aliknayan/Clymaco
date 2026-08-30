/**
 * @cross-org Rules are law, not client data. They are global, owned by Clymaco,
 * and read without an org scope.
 */
import { asc, desc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { rules, rulesets } from './schema';

export type RuleSummary = {
  id: string;
  key: string;
  version: number;
  marketCode: string;
  streamCode: string;
  ruleType: string;
  legalRef: string;
  sourceUrl: string;
  verifiedOn: string;
  confidence: 'high' | 'medium' | 'low';
  supersededBy: string | null;
  daysSinceVerified: number;
};

const DAY = 86_400_000;

export function daysSince(isoDate: string, now: Date): number {
  const parsed = Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed)) return Number.POSITIVE_INFINITY;
  return Math.floor((now.getTime() - parsed) / DAY);
}

export async function listRules(now: Date): Promise<RuleSummary[]> {
  const rows = await db
    .select()
    .from(rules)
    .orderBy(asc(rules.marketCode), asc(rules.streamCode), asc(rules.key), asc(rules.version));

  return rows.map((row) => ({
    id: row.id,
    key: row.key,
    version: row.version,
    marketCode: row.marketCode,
    streamCode: row.streamCode,
    ruleType: row.ruleType,
    legalRef: row.legalRef,
    sourceUrl: row.sourceUrl,
    verifiedOn: row.verifiedOn,
    confidence: row.confidence,
    supersededBy: row.supersededBy,
    daysSinceVerified: daysSince(row.verifiedOn, now),
  }));
}

export async function listRulesets(limit = 10) {
  return db
    .select({
      version: rulesets.version,
      ruleIds: rulesets.ruleIds,
      note: rulesets.note,
      publishedAt: rulesets.publishedAt,
    })
    .from(rulesets)
    .orderBy(desc(rulesets.publishedAt))
    .limit(limit);
}
