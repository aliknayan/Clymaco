# Open questions and blocking inputs

Answers go in this file, or in `docs/legal-spec.md` where the specification covers
them. Nothing here is answered by the build. Where a question is unanswered, the
phase that needs it does not start.

## Blocking, phase 3 onward

1. ~~`docs/legal-spec.md` is absent.~~ Closed. The structural half was authored by
   the build at the operator's instruction, see the provenance note at the top of
   that file. The legal half remains open as item 2 below.
2. **The rule pack.** Phase 4 builds the engine and loads exactly one example rule,
   quoted from the specification. Every other rule (EU PPWR spine, DE, FR, GB and the
   three US states) is authored by the operator with `legal_ref`, `source_url` and
   `verified_on`. Until that pack exists there is no determination worth showing a
   client.
3. **Canonical material list.** Phase 7 seeds the canonical taxonomy from operator
   input only. Local market codes and fee bands are supplied, never derived.

## Answered in the specification, overrule if wrong

These were open. The build took each one as a structural decision and recorded it
in `docs/legal-spec.md`. Say the word on any of them and it changes.

4. **Questionnaire branching.** Channel, brand position and volume repeat per
   country (stage 2), goods repeat per country (stage 3), packaging is asked once
   for the whole response (stage 4). Spec section 2.
5. **Stream codes.** Fixed internal taxonomy: `PKG_HOUSEHOLD`, `PKG_COMMERCIAL`,
   `EEE`, `BATTERIES`, `TEXTILES`, `SUP`. Which exist in a market is rule pack
   content, not taxonomy. Spec section 1.4.
6. **Channel reference.** `IMPORTER_OF_RECORD`, `DISTRIBUTOR`,
   `MARKETPLACE_THIRD_PARTY`, `DIRECT_TO_CONSUMER`, `PRIVATE_LABEL`, `OTHER`.
   Spec section 1.5.
7. **Verdict D routing.** D blocks the row, not the determination. A D row is
   stored and shown, and is withheld from client facing PDFs until a consultant
   determines it. Spec section 1.2.
8. **Turnover bands.** Not used for anything legal. `org.turnover_band` stays free
   text, and the diagnostic uses container bands for triage only, which no rule may
   test in place of measured tonnage. Spec section 2.1. Real bands still needed if
   any market's threshold is turnover based.
9. **Diagnostic to client conversion.** The response is referenced, not copied. A
   converted response keeps its id and gains an `org_id`, so the public answer can
   be replayed against a later ruleset.
10. **Buyer identity.** Deferred to phase 11, still open.

## Still open, operator only

11. The rule pack itself. See `docs/README.md`.
12. Filing frequencies and deadlines, spec section 6.
13. Local material codes and fee bands per market, spec section 7.2.
14. The per market required field list for each data pack adapter, spec section 4.
