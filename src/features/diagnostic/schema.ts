import { index, jsonb, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { orgs } from '@/features/auth/schema';

export const diagnosticStatusEnum = pgEnum('diagnostic_status', [
  'started',
  'completed',
  'converted',
]);

/**
 * One public diagnostic submission.
 *
 * Not a tenant table: a response is created before any org exists, by somebody
 * who is not signed in. On conversion it keeps its id and gains an org_id, so a
 * public answer can be replayed against a later ruleset rather than copied and
 * quietly diverging from what the customer was actually told.
 */
export const diagnosticResponses = pgTable(
  'diagnostic_response',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    questionnaireId: text('questionnaire_id').notNull(),
    questionnaireVersion: text('questionnaire_version').notNull(),
    /** The raw answer map, exactly as validated. Never edited in place. */
    answers: jsonb('answers').notNull(),
    status: diagnosticStatusEnum('status').notNull().default('started'),

    companyName: text('company_name'),
    contactEmail: text('contact_email'),
    contactPhone: text('contact_phone'),

    source: text('source'),
    utmSource: text('utm_source'),
    utmMedium: text('utm_medium'),
    utmCampaign: text('utm_campaign'),
    referrer: text('referrer'),

    /** Set when the response converts into a client org. Null until then. */
    orgId: text('org_id').references(() => orgs.id, { onDelete: 'set null' }),

    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    index('diagnostic_response_status_idx').on(table.status, table.createdAt),
    index('diagnostic_response_org_idx').on(table.orgId),
    index('diagnostic_response_email_idx').on(table.contactEmail),
  ],
);

export type DiagnosticResponse = typeof diagnosticResponses.$inferSelect;
