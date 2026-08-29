# docs

| File                | What it is                                                                                                                                                                          | Owner                         |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `legal-spec.md`     | The v0.1 platform specification. Source of the domain model, the questionnaire question set, the field lists and the rule predicate format. **Not present in this repository yet.** | Operator                      |
| `open-questions.md` | Blocking inputs and points the build needs decided before the phases that depend on them.                                                                                           | Operator answers, build reads |
| `architecture.md`   | Folder structure, phase map, and the conventions that are not obvious from CLAUDE.md.                                                                                               | Build                         |
| `facts.md`          | Every fact key the rule engine can read, with type and possible values. Written in phase 4.                                                                                         | Build                         |

## The missing specification

`docs/legal-spec.md` is referenced by CLAUDE.md rule 1 and by phases 3, 4, 5, 6, 8
and 10. It is not in the repository. Nothing that depends on it has been written,
and nothing in it has been reconstructed from memory or inference, because a
plausible reconstruction of a legal rule is worse than no rule at all.

To unblock, copy the specification in:

```bash
cp path/to/exporter-epr-platform-spec.md docs/legal-spec.md
```

The build reads these parts of it:

- Section 1 and section 7.3: the determination model and the JSON rule predicate format (phase 4)
- Section 2: the Stage 0 to Stage 5 question set (phase 3)
- Section 3: the Liability Register field set (phase 5)
- Section 6: the filing frequency table behind the deadline calendar (phase 10)
- Section 7.2: the product, packaging, material and evidence tables (phases 6 and 7)
