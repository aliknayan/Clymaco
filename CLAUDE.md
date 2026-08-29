# Clymaco EPR Portal

## What this is

A multi-tenant compliance platform for Indian exporters shipping to the EU, UK and US.
It determines whether an exporter carries Extended Producer Responsibility (EPR)
liability in each destination market, and where it does not, it produces the packaging
data its overseas buyers legally need.

Operated by Clymaco Sustainability Services LLP. Users are Clymaco consultants and
their exporter clients, plus read-only access for those clients' overseas buyers.

## Non-negotiable rules

1. **Never invent a legal rule.** All jurisdiction rules, thresholds, deadlines,
   and citations come from seed data supplied by the operator, with a `source_url`
   and a `verified_on` date. If a rule is missing, raise it as a TODO and stop. Do
   not approximate, do not infer from training data, do not fill gaps.
   `docs/legal-spec.md` holds the structure (question set, predicate format, field
   sets, enumerations) and was authored by the build. Every legal cell in it is
   marked `TODO(operator)` and is empty. A structural decision may be taken there.
   A legal one may not, in that file or anywhere else.
2. **No LLM in the verdict path.** Determinations are produced by a deterministic
   rule engine over stored rules. Language models may draft text, extract data from
   uploaded documents and explain results, never decide them.
3. **Every determination is reproducible.** Store the input snapshot and the ruleset
   version. Re-running a determination ID must yield byte-identical obligations.
4. **Tenant isolation is a security boundary.** Every query touching client data is
   scoped by `orgId`. There is no unscoped read. Write a test for this.
5. **Evidence is immutable.** Uploaded files are content-addressed by SHA-256 and
   never overwritten. Corrections create a new version.
6. **Audit everything.** Any create, update or delete on client, product, packaging,
   rule, determination or filing writes an audit_log row with actor, before and after.
7. **No em dashes in any user-facing copy, PDF, email or seed content.** Use commas,
   full stops or brackets. This applies to generated text as well.

## Stack

Next.js 15 App Router, TypeScript strict, Tailwind, shadcn/ui, Drizzle ORM,
Postgres (Neon), Auth.js v5, Cloudflare R2, Resend, Playwright for PDF, Vercel.

## Conventions

- Server Actions for mutations, Route Handlers only for webhooks and file streaming
- Zod schema for every input at the boundary, inferred types downstream
- All money in paise, all weights in grams as integers, all dates as UTC ISO strings
- Feature folders under `src/features/<domain>`, shared UI in `src/components`
- No `any`. No disabled lint rules without a comment explaining why
- Migrations are checked in and never edited after being applied

## Design system

House style, matches the Clymaco book and site.

- Paper `#E6E9E2`, ink `#0F231C`, house green `#1A7A54`, deep green `#0F3D2E`
- Amber `#B4741A` for warnings, red `#8C2F1E` for obligated verdicts
- Type: Source Serif 4 for body and documents, Archivo for headings and UI,
  IBM Plex Mono for identifiers, codes and figures
- Dense, document-like, ledger aesthetic. Dotted leaders for figure rows.
  No gradients, no shadows, no rounded pills. It should read like a compliance
  register, not a SaaS landing page.

## Domain vocabulary

- **Producer**: the party legally obligated in a given market. Rarely the exporter.
- **Verdict**: A obligated, B not obligated with statutory data duty,
  C not obligated with contractual data duty, D contested, human determination needed.
- **Obligation**: one row per market x stream x channel. Never per company.
- **Data pack**: the country-specific packaging dataset delivered to a buyer.
- **Canonical material**: Clymaco's internal material code, mapped per market.

## Commands

- `pnpm dev` local
- `pnpm db:generate` then `pnpm db:migrate` for schema changes
- `pnpm db:seed` loads rules and reference data from `seed/`
- `pnpm test` vitest
- `pnpm typecheck`

## Working style

Work in small, reviewable increments. After each phase, run typecheck and tests
before saying it is done. Ask before adding a dependency. Ask before changing the
schema of an existing table. Never commit secrets.
