# Clymaco EPR Portal

Multi-tenant compliance platform for Indian exporters shipping to the EU, UK and US.
It determines whether an exporter carries Extended Producer Responsibility liability
in each destination market, and where it does not, it produces the packaging data its
overseas buyers need.

Operated by Clymaco Sustainability Services LLP.

Read `CLAUDE.md` before changing anything. Rule 1 in that file governs the whole
build: no legal rule, threshold, deadline or citation is ever invented, inferred or
approximated. They come from `docs/legal-spec.md` or from operator supplied seed data.

## Status

| Phase                                    | State                                                         |
| ---------------------------------------- | ------------------------------------------------------------- |
| 1, bootstrap and skeleton                | complete                                                      |
| 2, auth, tenancy, roles, audit           | not started                                                   |
| 3 to 5, diagnostic, rule engine, reports | blocked on `docs/legal-spec.md`, see `docs/open-questions.md` |

## Stack

Next.js 15 (App Router), TypeScript strict, Tailwind v4, Drizzle ORM against Postgres,
Vitest, ESLint and Prettier. Auth.js v5, Cloudflare R2, Resend, Playwright and Sentry
arrive with the phases that need them.

## Local setup

Requires Node 22 and pnpm 10.

```bash
pnpm install
cp .env.example .env.local     # then fill in DATABASE_URL
pnpm db:generate               # only after a schema change
pnpm db:migrate                # apply migrations
pnpm dev                       # http://localhost:3000
```

### Minimum .env.local

The database and an auth secret are required. Everything else in `.env.example`
belongs to a later phase, or is optional in development.

```
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
DATABASE_URL_UNPOOLED="postgresql://user:password@host/dbname?sslmode=require"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
APP_ENV="development"
AUTH_SECRET="generate with: openssl rand -base64 32"
AUTH_URL="http://localhost:3000"
```

On Neon, `DATABASE_URL` is the pooled string (host contains `-pooler`) and
`DATABASE_URL_UNPOOLED` is the direct one. Migrations use the direct string.

A local Postgres works equally well:

```bash
createdb clymaco_dev
DATABASE_URL="postgresql://localhost:5432/clymaco_dev"
```

### First sign in

Access is by invitation: a sign in link is only issued to an address that already
holds a membership, so seed one first.

```bash
SEED_PLATFORM_ADMIN_EMAIL=you@clymaco.com pnpm db:seed
pnpm dev
```

Then open `/signin` and ask for a link. With `RESEND_API_KEY` unset, the link is
printed to the server console instead of being emailed, which is the intended
development path. It is refused outright in a production build, so a deployment
without a Resend key fails loudly rather than silently locking everybody out.

Google sign in appears only when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set.
The callback URL to register with Google is
`{NEXT_PUBLIC_APP_URL}/api/auth/callback/google`.

### Roles and tenancy

| Role             | Sees                                                                           |
| ---------------- | ------------------------------------------------------------------------------ |
| `PLATFORM_ADMIN` | Clymaco org, may act for any client org, plus rule and material administration |
| `CONSULTANT`     | Clymaco org, may act for any client org                                        |
| `CLIENT_ADMIN`   | Its own org only                                                               |
| `CLIENT_USER`    | Its own org only                                                               |
| `BUYER_READONLY` | Only packs shared with it (phase 11)                                           |

Clymaco staff pick the org they are acting for from the switcher in the top bar,
and that choice is recorded on every audit row. Client users have no switcher, and
the server refuses a switch regardless of what is submitted.

Client data is read and written through `TenantDb` (`src/lib/db/tenant.ts`), which
adds the org predicate itself and strips `orgId` from insert payloads so it cannot
be set by a caller. A feature file that reaches for the raw client instead must
carry a `@cross-org` comment saying why, and `tests/tenant-scoping.test.ts` fails
the build if it does not.

### Verify the install

```bash
pnpm typecheck
pnpm test
pnpm build
curl -s localhost:3000/api/health
```

`/api/health` returns 200 with the query latency when the database is reachable, and
503 with the reason when it is not. It is the deploy smoke check.

The test suite needs no database of its own. Tenancy and audit tests run against
PGlite, an in process Postgres, built from the checked in migrations.

## Commands

| Command            | Does                                          |
| ------------------ | --------------------------------------------- |
| `pnpm dev`         | Development server                            |
| `pnpm build`       | Production build, runs lint and type checking |
| `pnpm typecheck`   | `tsc --noEmit`                                |
| `pnpm test`        | Vitest, once                                  |
| `pnpm test:watch`  | Vitest, watching                              |
| `pnpm format`      | Prettier write                                |
| `pnpm db:generate` | Generate a migration from the Drizzle schema  |
| `pnpm db:migrate`  | Apply migrations in `drizzle/`                |
| `pnpm db:studio`   | Drizzle Studio                                |
| `pnpm db:seed`     | Load `seed/` reference data (from phase 4)    |

## How a determination is produced

1. The public diagnostic at `/check` stores a `diagnostic_response`.
2. The fact extractor turns the answers into candidate scopes, one per market,
   stream and channel, each with a flat fact object. Unanswered questions become
   absent facts, never defaults.
3. The engine evaluates the rules for each scope. It is a pure function of the
   facts and the ruleset: no clock, no database, no network, no model. The
   evaluation date is passed in.
4. A fact nobody supplied is unknown, not false. A rule reading one does not fire
   and the obligation records which facts were missing.
5. Two rules that disagree produce verdict D with both recorded. The engine never
   picks a side, and no rule may author D itself.
6. The determination stores the fact snapshot and the ruleset version, so
   re-running it later applies exactly the rules that were applied then.

`docs/facts.md` lists every fact a rule may read, and is generated from the code
by `pnpm docs:facts`. A rule reading anything else does not load.

## Conventions

See `CLAUDE.md` for the full set. The ones that bite most often:

- Server Actions for mutations. Route Handlers only for webhooks and file streaming.
- A Zod schema at every boundary, inferred types downstream.
- Weights in integer milligrams internally, displayed in grams. Money in paise. Dates
  as UTC ISO strings.
- No `any`, and no disabled lint rule without a comment saying why.
- No em dashes in any user facing copy. `tests/house-copy.test.ts` enforces it.

## Repository notes

`index.html` at the repository root is the existing public marketing site and is not
part of the Next.js application. It is left in place and excluded from lint and
formatting.
