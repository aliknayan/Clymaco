# Architecture

One Next.js application. One deployment. No separate API service.

## Folder structure

```
CLAUDE.md                    project rules, read by Claude Code on every session
docs/                        specification, open questions, fact dictionary
drizzle/                     generated migrations, checked in, never edited after applying
seed/                        rules, questionnaires and reference data as JSON, loaded by pnpm db:seed
src/
  app/                       routes only, thin. App Router
    (auth)/                  sign in and the magic link landing
    (portal)/                authenticated workspace, guarded by its layout
    (public)/                unauthenticated: /check and the free snapshot        phase 3
    (print)/                 print styled routes that Playwright renders to PDF   phase 5
    api/auth/[...nextauth]/  Auth.js route handler
    api/health/              database reachability probe
  components/
    ui/                      house primitives (button, panel, status dot, table)
    shell/                   top bar, left nav, page header
  features/<domain>/         the actual work: schema, queries, actions, ui, tests
    actions.ts               Server Actions, Zod validated at the boundary
    queries.ts               reads, org scoped
    schema.ts                Drizzle tables for the slice
    <name>.test.ts           colocated unit tests
  lib/
    db/                      client, schema barrel, migrate script
    env.ts                   Zod validated environment, fails at boot not at query
    health/                  reachability checks
    utils/                   cn and other small shared helpers
tests/                       cross cutting tests (design tokens, house copy, e2e)
```

Feature slices are the unit of work. A slice owns its tables, its actions and its
tests. Shared code moves to `src/lib` only once a second slice needs it.

## Phase map

| Phase    | Delivers                                                            | Depends on                       |
| -------- | ------------------------------------------------------------------- | -------------------------------- |
| 1        | Skeleton, design tokens, shell, health check                        | nothing                          |
| 2        | Auth.js, org, membership, roles, audit log, tenant scoping          | 1                                |
| 3        | Config driven questionnaire, `/check`, diagnostic storage           | 2, legal spec section 2          |
| 4        | Rule table, evaluator, fact extractor, determination and obligation | 2, legal spec sections 1 and 7.3 |
| 5        | Snapshot, liability register, Playwright PDFs                       | 3, 4, a rule pack                |
| 6 to 9   | Products, packaging, materials, shipments, data packs               | 2, legal spec section 7.2        |
| 10 to 12 | Calendar, buyer portal, rule authoring, hardening                   | as sequenced                     |

## Rules that shape the code

- The verdict path is pure. `evaluate(facts, ruleset)` does no I/O, makes no network
  call and reads no clock. Everything time dependent is passed in as a fact.
- Reads of tenant data go through TenantDb, which injects the org predicate and
  removes orgId from insert payloads. A feature file that imports the raw client
  must carry a `@cross-org` comment, and a test enforces it.
- Identity is resolved once per request into an ActiveContext (user, org, role).
  Nothing below that layer re-reads cookies or the session table.
- Sessions live in the database, not in a token, so a revoked membership takes
  effect on the next request.
- Money in paise, weights in integer milligrams internally and displayed in grams,
  dates as UTC ISO strings.
