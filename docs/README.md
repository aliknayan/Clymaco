# docs

| File                | What it is                                                                                                                                                                          | Owner                         |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `legal-spec.md`     | The v0.1 platform specification. Source of the domain model, the questionnaire question set, the field lists and the rule predicate format. **Not present in this repository yet.** | Operator                      |
| `open-questions.md` | Blocking inputs and points the build needs decided before the phases that depend on them.                                                                                           | Operator answers, build reads |
| `architecture.md`   | Folder structure, phase map, and the conventions that are not obvious from CLAUDE.md.                                                                                               | Build                         |
| `facts.md`          | Every fact key the rule engine can read, with type and possible values. Written in phase 4.                                                                                         | Build                         |

## Where the law comes from

`docs/legal-spec.md` deliberately contains no law. Section 8 of it lists what is
absent, and every one of those is operator input:

1. Thresholds, per market.
2. Filing deadlines and frequencies, per market and stream.
3. Obligated party tests for real jurisdictions.
4. Citations, legal references and source URLs.
5. Local material codes and fee bands.
6. Which streams are regulated in which market.

These enter as seed data under `seed/rules/` and `seed/deadlines/`, each row with
a `source_url` and a `verified_on` date. The phase 4 seed loader rejects any rule
without both. `seed/rules/README.md` carries the authoring format.

The rule pack is the long pole and it is not a coding task. The build cannot start
it, cannot check it and cannot fill a gap in it.
