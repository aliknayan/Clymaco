import { createHash } from 'node:crypto';
import type { Rule } from './engine';

/**
 * A ruleset version is a hash of the exact rule ids it contains. Two runs over
 * the same rules produce the same version, and a determination that records one
 * can be replayed against precisely those rules rather than against whatever the
 * pack has become since.
 */
export function computeRulesetVersion(rules: Rule[]): string {
  const ids = rules.map((rule) => rule.id).sort();
  if (ids.length === 0) return 'rs_empty';
  const digest = createHash('sha256').update(ids.join('\n')).digest('hex');
  return `rs_${digest.slice(0, 16)}`;
}

export function ruleIdsOf(rules: Rule[]): string[] {
  return rules.map((rule) => rule.id).sort();
}
