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

Only the database is required to run phase 1. Every other variable in `.env.example`
belongs to a later phase and is optional until that phase lands.

```
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
DATABASE_URL_UNPOOLED="postgresql://user:password@host/dbname?sslmode=require"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
APP_ENV="development"
```

On Neon, `DATABASE_URL` is the pooled string (host contains `-pooler`) and
`DATABASE_URL_UNPOOLED` is the direct one. Migrations use the direct string.

A local Postgres works equally well:

```bash
createdb clymaco_dev
DATABASE_URL="postgresql://localhost:5432/clymaco_dev"
```

### Verify the install

```bash
pnpm typecheck
pnpm test
pnpm build
curl -s localhost:3000/api/health
```

`/api/health` returns 200 with the query latency when the database is reachable, and
503 with the reason when it is not. It is the deploy smoke check.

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
