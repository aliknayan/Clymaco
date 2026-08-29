import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { AdapterAccountType } from 'next-auth/adapters';

/* -------------------------------------------------------------------------
   Auth.js v5 standard tables. Shapes are fixed by @auth/drizzle-adapter and
   must not be changed except to add columns the adapter ignores.
------------------------------------------------------------------------- */

export const users = pgTable('user', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text('name'),
  email: text('email').notNull().unique(),
  emailVerified: timestamp('email_verified', { withTimezone: true, mode: 'date' }),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
});

export const accounts = pgTable(
  'account',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<AdapterAccountType>().notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (table) => [primaryKey({ columns: [table.provider, table.providerAccountId] })],
);

export const sessions = pgTable('session', {
  sessionToken: text('session_token').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true, mode: 'date' }).notNull(),
});

export const verificationTokens = pgTable(
  'verification_token',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { withTimezone: true, mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

/* -------------------------------------------------------------------------
   Tenancy
------------------------------------------------------------------------- */

export const orgTypeEnum = pgEnum('org_type', ['clymaco', 'client']);

export const roleEnum = pgEnum('role', [
  'PLATFORM_ADMIN',
  'CONSULTANT',
  'CLIENT_ADMIN',
  'CLIENT_USER',
  'BUYER_READONLY',
]);

export const orgs = pgTable(
  'org',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text('name').notNull(),
    type: orgTypeEnum('type').notNull(),
    legalName: text('legal_name'),
    /** Importer Exporter Code. Ten characters, issued by DGFT. */
    iec: text('iec'),
    gstin: text('gstin'),
    /** ISO 3166-1 alpha-2, upper case. The org's own country, not a market. */
    country: text('country').notNull().default('IN'),
    /**
     * Free text until the operator fixes the bands and their currency.
     * See docs/open-questions.md question 8.
     */
    turnoverBand: text('turnover_band'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('org_iec_unique').on(table.iec)],
);

export const memberships = pgTable(
  'membership',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orgId: text('org_id')
      .notNull()
      .references(() => orgs.id, { onDelete: 'cascade' }),
    role: roleEnum('role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.orgId] }),
    index('membership_org_idx').on(table.orgId),
  ],
);

/* -------------------------------------------------------------------------
   Audit
------------------------------------------------------------------------- */

export const auditLog = pgTable(
  'audit_log',
  {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    /** The org the actor was acting for, which for Clymaco staff is the client org. */
    actorOrgId: text('actor_org_id').references(() => orgs.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    objectType: text('object_type').notNull(),
    objectId: text('object_id').notNull(),
    before: jsonb('before'),
    after: jsonb('after'),
    ip: text('ip'),
    at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_log_object_idx').on(table.objectType, table.objectId),
    index('audit_log_org_idx').on(table.actorOrgId, table.at),
  ],
);

export type Org = typeof orgs.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type AuditLogRow = typeof auditLog.$inferSelect;
