import { evaluate, missingFacts, type PredicateNode } from './predicate';
import type { ChannelCode, StreamCode, Verdict } from './facts';
import type { FactBundle, Scope } from './extract';

export const RULE_TYPES = [
  'producer_test',
  'registration',
  'ar_requirement',
  'threshold',
  'data_duty',
] as const;
export type RuleType = (typeof RULE_TYPES)[number];

export const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

export type RuleEffect = {
  verdict?: Verdict;
  obligatedParty?: string;
  registrationRequired?: boolean;
  arRequired?: boolean;
  arBasis?: string;
  thresholdResult?: Record<string, unknown>;
  deadlineHint?: string;
  nextReview?: string;
};

export type Rule = {
  /** `${key}@${version}`, stable and quotable in an audit. */
  id: string;
  key: string;
  version: number;
  marketCode: string;
  streamCode: StreamCode;
  ruleType: RuleType;
  logic: PredicateNode;
  effect: RuleEffect;
  legalRef: string;
  sourceUrl: string;
  /** ISO date, required. A rule without one never reaches this type. */
  verifiedOn: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  confidence: Confidence;
};

export type ObligationResult = {
  marketCode: string;
  streamCode: StreamCode;
  channelRef: ChannelCode;
  verdict: Verdict;
  legalBasis: string | null;
  sourceUrl: string | null;
  verifiedOn: string | null;
  confidence: Confidence | null;
  obligatedParty: string | null;
  registrationRequired: boolean | null;
  arRequired: boolean | null;
  arBasis: string | null;
  thresholdResult: Record<string, unknown> | null;
  deadlineHint: string | null;
  nextReview: string | null;
  openItems: string[];
  firedRuleIds: string[];
  staleBasis: boolean;
};

export type DeterminationResult = { obligations: ObligationResult[] };

export const STALENESS_DAYS = 180;

function toUtcDays(iso: string): number | null {
  const parsed = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(parsed) ? null : Math.floor(parsed / 86_400_000);
}

function withinWindow(rule: Rule, evaluatedOn: string): boolean {
  const today = toUtcDays(evaluatedOn);
  if (today === null) return false;
  if (rule.effectiveFrom) {
    const from = toUtcDays(rule.effectiveFrom);
    if (from !== null && today < from) return false;
  }
  if (rule.effectiveTo) {
    const to = toUtcDays(rule.effectiveTo);
    if (to !== null && today > to) return false;
  }
  return true;
}

function isStale(rule: Rule, evaluatedOn: string, stalenessDays: number): boolean {
  const today = toUtcDays(evaluatedOn);
  const verified = toUtcDays(rule.verifiedOn);
  if (today === null || verified === null) return true;
  return today - verified > stalenessDays;
}

function lowestConfidence(rules: Rule[]): Confidence | null {
  let worst: Confidence | null = null;
  for (const rule of rules) {
    if (worst === null) worst = rule.confidence;
    else if (CONFIDENCE_LEVELS.indexOf(rule.confidence) > CONFIDENCE_LEVELS.indexOf(worst)) {
      worst = rule.confidence;
    }
  }
  return worst;
}

function applyBoolean(
  field: 'registrationRequired' | 'arRequired',
  fired: Rule[],
  openItems: string[],
): boolean | null {
  const values = fired
    .map((rule) => rule.effect[field])
    .filter((value): value is boolean => typeof value === 'boolean');
  if (values.length === 0) return null;
  const distinct = new Set(values);
  if (distinct.size > 1) {
    openItems.push(
      `Rules disagree about ${field === 'arRequired' ? 'an authorised representative' : 'registration'}. A consultant must decide.`,
    );
    return null;
  }
  return values[0] ?? null;
}

function evaluateScope(
  scope: Scope,
  rules: Rule[],
  evaluatedOn: string,
  stalenessDays: number,
): ObligationResult {
  const openItems = [...scope.openItems];
  const fired: Rule[] = [];

  const candidates = rules
    .filter((rule) => rule.marketCode === scope.marketCode && rule.streamCode === scope.streamCode)
    .filter((rule) => withinWindow(rule, evaluatedOn))
    .sort((left, right) => left.id.localeCompare(right.id));

  for (const rule of candidates) {
    const outcome = evaluate(rule.logic, scope.facts);
    if (outcome === true) {
      fired.push(rule);
      continue;
    }
    if (outcome === 'unknown') {
      const missing = missingFacts(rule.logic, scope.facts);
      openItems.push(`Rule ${rule.key} could not be decided without: ${missing.join(', ')}.`);
    }
  }

  // Verdict. producer_test and data_duty both speak to it, and a disagreement
  // between any two of them is contested, never resolved by precedence.
  const verdictRules = fired.filter(
    (rule) => rule.ruleType === 'producer_test' || rule.ruleType === 'data_duty',
  );
  const verdicts = new Set(
    verdictRules.map((rule) => rule.effect.verdict).filter((value): value is Verdict => !!value),
  );

  let verdict: Verdict = 'D';
  let deciding: Rule | null = null;

  if (verdicts.size === 1) {
    const only = [...verdicts][0];
    verdict = only ?? 'D';
    deciding =
      verdictRules.find(
        (rule) => rule.effect.verdict === verdict && rule.ruleType === 'producer_test',
      ) ??
      verdictRules.find((rule) => rule.effect.verdict === verdict) ??
      null;
    if (verdictRules.length > 1) {
      openItems.push(
        `More than one rule reaches the same answer here (${verdictRules.map((rule) => rule.key).join(', ')}). The rule pack should say it once.`,
      );
    }
  } else if (verdicts.size > 1) {
    openItems.push(
      `Rules disagree: ${verdictRules
        .map((rule) => `${rule.key} says ${rule.effect.verdict}`)
        .join(', ')}. A consultant must determine this row.`,
    );
  } else if (candidates.length === 0) {
    openItems.push(
      `No rule covers ${scope.marketCode} for ${scope.streamCode}. This is a gap in the rule pack, not a finding about the client.`,
    );
  } else {
    openItems.push(
      `No rule reached an answer for ${scope.marketCode} and ${scope.streamCode}. A consultant must determine this row.`,
    );
  }

  const registrationRequired = applyBoolean('registrationRequired', fired, openItems);
  const arRequired = applyBoolean('arRequired', fired, openItems);

  const arBasis = fired.find((rule) => rule.effect.arBasis)?.effect.arBasis ?? null;
  const thresholdResult =
    fired.find((rule) => rule.effect.thresholdResult)?.effect.thresholdResult ?? null;
  const deadlineHint = fired.find((rule) => rule.effect.deadlineHint)?.effect.deadlineHint ?? null;
  const nextReview = fired.find((rule) => rule.effect.nextReview)?.effect.nextReview ?? null;
  const obligatedParty =
    deciding?.effect.obligatedParty ??
    fired.find((rule) => rule.effect.obligatedParty)?.effect.obligatedParty ??
    null;

  if ((verdict === 'B' || verdict === 'C') && !obligatedParty) {
    openItems.push(
      'The rule does not name who does carry the duty here. The rule pack should say.',
    );
  }

  const staleRules = fired.filter((rule) => isStale(rule, evaluatedOn, stalenessDays));
  if (staleRules.length > 0) {
    openItems.push(
      `Verified more than ${stalenessDays} days ago: ${staleRules.map((rule) => rule.key).join(', ')}. Re-verify before this reaches a client document.`,
    );
  }

  return {
    marketCode: scope.marketCode,
    streamCode: scope.streamCode,
    channelRef: scope.channelCode,
    verdict,
    legalBasis: deciding?.legalRef ?? null,
    sourceUrl: deciding?.sourceUrl ?? null,
    verifiedOn: deciding?.verifiedOn ?? null,
    confidence: lowestConfidence(fired),
    obligatedParty,
    registrationRequired,
    arRequired,
    arBasis,
    thresholdResult,
    deadlineHint,
    nextReview,
    openItems,
    firedRuleIds: fired.map((rule) => rule.id).sort(),
    staleBasis: staleRules.length > 0,
  };
}

/**
 * The determination.
 *
 * A pure function of the facts and the ruleset. No clock, no database, no
 * network, no model. Re-running it with the same arguments produces the same
 * obligations, in the same order, for as long as the code exists.
 */
export function runDetermination(
  bundle: FactBundle,
  rules: Rule[],
  options: { stalenessDays?: number } = {},
): DeterminationResult {
  const stalenessDays = options.stalenessDays ?? STALENESS_DAYS;
  const obligations = bundle.scopes.map((scope) =>
    evaluateScope(scope, rules, bundle.evaluatedOn, stalenessDays),
  );
  return { obligations };
}
