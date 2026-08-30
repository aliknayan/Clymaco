import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { orgs, users } from '@/features/auth/schema';
import { diagnosticResponses } from '@/features/diagnostic/schema';

export const ruleTypeEnum = pgEnum('rule_type', [
  'producer_test',
  'registration',
  'ar_requirement',
  'threshold',
  'data_duty',
]);

export const confidenceEnum = pgEnum('confidence', ['high', 'medium', 'low']);

export const verdictEnum = pgEnum('verdict', ['A', 'B', 'C', 'D']);

export const determinationSourceEnum = pgEnum('determination_source', ['diagnostic', 'profile']);

/**
 * Rules are append only. An edit is a new version of the same key, and the old
 * row stays exactly as it was, because a determination issued last year has to
 * remain explicable in terms of the rule that was actually applied.
 *
 * Global, not tenant scoped: a rule is law, not client data.
 */
export const rules = pgTable(
  'rule',
  {
    /** `${key}@${version}`. */
    id: text('id').primaryKey(),
    key: text('key').notNull(),
    version: integer('version').notNull(),
    marketCode: text('market_code').notNull(),
    streamCode: text('stream_code').notNull(),
    ruleType: ruleTypeEnum('rule_type').notNull(),
    logic: jsonb('logic').notNull(),
    effect: jsonb('effect').notNull(),
    legalRef: text('legal_ref').notNull(),
    sourceUrl: text('source_url').notNull(),
    verifiedOn: date('verified_on').notNull(),
    effectiveFrom: date('effective_from'),
    effectiveTo: date('effective_to'),
    confidence: confidenceEnum('confidence').notNull(),
    supersededBy: text('superseded_by'),
    createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('rule_key_version_unique').on(table.key, table.version),
    index('rule_market_stream_idx').on(table.marketCode, table.streamCode),
    index('rule_verified_idx').on(table.verifiedOn),
  ],
);

/**
 * A published, immutable set of rule ids. A determination records which one it
 * used, so re-running it later loads exactly the rules that were applied and
 * not whatever the pack has become since.
 */
export const rulesets = pgTable('ruleset', {
  version: text('version').primaryKey(),
  ruleIds: jsonb('rule_ids').notNull(),
  note: text('note'),
  publishedBy: text('published_by').references(() => users.id, { onDelete: 'set null' }),
  publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
});

export const determinations = pgTable(
  'determination',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    /** Null for a public diagnostic, set once the response converts to a client. */
    orgId: text('org_id').references(() => orgs.id, { onDelete: 'cascade' }),
    source: determinationSourceEnum('source').notNull(),
    diagnosticResponseId: text('diagnostic_response_id').references(() => diagnosticResponses.id, {
      onDelete: 'set null',
    }),
    /** The exact fact bundle the engine was given. Replaying it must be enough. */
    inputSnapshot: jsonb('input_snapshot').notNull(),
    rulesetVersion: text('ruleset_version')
      .notNull()
      .references(() => rulesets.version),
    /** The date the engine was told to evaluate for, not the wall clock. */
    evaluatedOn: date('evaluated_on').notNull(),
    runOn: timestamp('run_on', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    runBy: text('run_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => [
    index('determination_org_idx').on(table.orgId, table.runOn),
    index('determination_diagnostic_idx').on(table.diagnosticResponseId),
  ],
);

export const obligations = pgTable(
  'obligation',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    determinationId: text('determination_id')
      .notNull()
      .references(() => determinations.id, { onDelete: 'cascade' }),
    marketCode: text('market_code').notNull(),
    streamCode: text('stream_code').notNull(),
    channelRef: text('channel_ref').notNull(),
    verdict: verdictEnum('verdict').notNull(),
    legalBasis: text('legal_basis'),
    sourceUrl: text('source_url'),
    verifiedOn: date('verified_on'),
    confidence: confidenceEnum('confidence'),
    obligatedParty: text('obligated_party'),
    registrationRequired: boolean('registration_required'),
    arRequired: boolean('ar_required'),
    arBasis: text('ar_basis'),
    thresholdResult: jsonb('threshold_result'),
    deadlineHint: text('deadline_hint'),
    nextReview: date('next_review'),
    openItems: text('open_items').array().notNull().default([]),
    firedRuleIds: text('fired_rule_ids').array().notNull().default([]),
    /** True when any rule behind this row is past its re-verification window. */
    staleBasis: boolean('stale_basis').notNull().default(false),
  },
  (table) => [
    index('obligation_determination_idx').on(table.determinationId),
    index('obligation_market_idx').on(table.marketCode, table.streamCode),
  ],
);

export type RuleRow = typeof rules.$inferSelect;
export type DeterminationRow = typeof determinations.$inferSelect;
export type ObligationRow = typeof obligations.$inferSelect;
