# Open questions and blocking inputs

Answers go in this file, or in `docs/legal-spec.md` where the specification covers
them. Nothing here is answered by the build. Where a question is unanswered, the
phase that needs it does not start.

## Blocking, phase 3 onward

1. **`docs/legal-spec.md` is absent.** See `docs/README.md`. Phases 3, 4 and 5 need
   sections 1, 2, 3 and 7.3 verbatim. This is the single largest blocker.
2. **The rule pack.** Phase 4 builds the engine and loads exactly one example rule,
   quoted from the specification. Every other rule (EU PPWR spine, DE, FR, GB and the
   three US states) is authored by the operator with `legal_ref`, `source_url` and
   `verified_on`. Until that pack exists there is no determination worth showing a
   client.
3. **Canonical material list.** Phase 7 seeds the canonical taxonomy from operator
   input only. Local market codes and fee bands are supplied, never derived.

## Design questions the specification may already answer

Raised now so they are not discovered mid phase. If the specification answers one,
say which section and the question closes.

4. **Questionnaire branching.** Q3 (who receives the goods) and Q2 (volume) are
   asked once per country selected in Q1. Does the same apply to the product and
   packaging stage questions, or are those asked once for the whole response?
5. **Stream codes.** What is the canonical list (household packaging, commercial
   packaging, WEEE, batteries, textiles, others), and is it fixed across markets or
   declared per market?
6. **Channel reference.** `obligation.channel_ref` is one row per market x stream x
   channel. What is the enumerated channel list (importer of record, distributor,
   own marketplace listing, third party marketplace, direct to consumer, other)?
7. **Verdict D routing.** When two rules conflict, the obligation is verdict D with
   an open item. Does verdict D block the whole determination from client delivery,
   or only the affected row?
8. **Turnover bands.** `org.turnover_band` is enumerated in phase 2. What are the
   band boundaries, and in which currency?
9. **Diagnostic to client conversion.** When a diagnostic response converts, is the
   `diagnostic_response` copied into the new org, or referenced from it? This decides
   whether a public answer can later be replayed as an authenticated determination.
10. **Buyer identity.** In phase 11 a buyer can hold a `BUYER_READONLY` account.
    Is a buyer entity global to the platform, or created per client org?

## Answered by the operator

_(none yet)_
