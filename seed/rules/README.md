# Authoring the rule pack

One JSON file per market, named for it: `de.json`, `fr.json`, `gb.json`,
`us-ca.json`. Every file holds `{ "note": "...", "rules": [ ... ] }`.

Files whose name begins with an underscore are skipped, which is what
`_format-example.json` is for. Copy it, do not edit it.

The build wrote this format. The build did not write, and will not write, a
single rule in it.

## Authoring in a spreadsheet

One row per rule, these columns, then export to JSON. The `logic` column holds
the predicate as JSON text.

| Column           | Required | Notes                                                                       |
| ---------------- | -------- | --------------------------------------------------------------------------- |
| `key`            | yes      | Lower case, digits, hyphens. Stable forever. `de-pkg-producer-a`            |
| `version`        | yes      | Starts at 1. A change is a new version, never an edit                       |
| `market_code`    | yes      | `DE`, `GB`, `US-CA`. One rule per market, even where the text is identical  |
| `stream_code`    | yes      | `PKG_HOUSEHOLD`, `PKG_COMMERCIAL`, `EEE`, `BATTERIES`, `TEXTILES`, `SUP`    |
| `rule_type`      | yes      | `producer_test`, `registration`, `ar_requirement`, `threshold`, `data_duty` |
| `logic`          | yes      | The predicate, see below                                                    |
| `effect`         | yes      | What firing means, see below                                                |
| `legal_ref`      | yes      | The provision, as you would cite it in a report                             |
| `source_url`     | yes      | A link a reader can open. Not a search result, the source                   |
| `verified_on`    | yes      | The date you last read that source, `YYYY-MM-DD`                            |
| `effective_from` | no       | Leave empty if it is already in force                                       |
| `effective_to`   | no       | Set when a rule is scheduled to lapse                                       |
| `confidence`     | yes      | `high`, `medium`, `low`. Low is not a failure, it is honesty                |

## The predicate

```json
{ "all": [ <node>, ... ] }
{ "any": [ <node>, ... ] }
{ "not": <node> }
{ "fact": "scope.channel", "op": "eq", "value": "DISTRIBUTOR" }
```

Operators: `eq`, `neq`, `in`, `not_in`, `gt`, `gte`, `lt`, `lte`. `in` and
`not_in` take an array. The size operators take a number.

Facts are the keys in `docs/facts.md` and nothing else. A rule reading a key
that is not on that list does not load.

A fact the client never supplied is **unknown**, not false. A rule that reads an
unknown fact does not fire, and the obligation carries an open item naming what
was missing. This is deliberate: it is how a rule written as "obligated unless
established locally" avoids firing for everyone whose establishment nobody
asked about.

## The effect

Only the fields belonging to the rule type, and the loader enforces it.

| `rule_type`      | May set                                                                    |
| ---------------- | -------------------------------------------------------------------------- |
| `producer_test`  | `verdict` (A, B or C), `obligated_party`, `deadline_hint`, `next_review`   |
| `data_duty`      | `verdict` (B or C only), `obligated_party`, `deadline_hint`, `next_review` |
| `registration`   | `registration_required`, `deadline_hint`, `next_review`                    |
| `ar_requirement` | `ar_required`, `ar_basis`, `deadline_hint`, `next_review`                  |
| `threshold`      | `threshold_result`, `deadline_hint`, `next_review`                         |

`verdict` D may not be authored. D is what the engine returns when two rules
disagree, or when nothing answers. It is a statement about the rule pack, not
about the client.

Where the verdict is B or C, name `obligated_party`. Saying it is not the
exporter without saying who it is leaves the client with nothing to act on, and
the engine raises an open item when you do.

## What the loader refuses

Every one of these fails the seed run rather than loading a weakened rule.

1. A missing, empty or placeholder `source_url` or `legal_ref`. `TODO`, `TBD`,
   `n/a` and the like are treated as missing.
2. A `source_url` that is not an http link.
3. A missing `verified_on`, or one in the future.
4. A fact key that is not in `docs/facts.md`.
5. A `threshold` rule tested against `volume.band`. That band is triage. A
   threshold is tested against measured tonnage or it is not tested.
6. An effect field that does not belong to the rule type.
7. An authored verdict of D.
8. An empty `all` or `any`, a membership test against a scalar, a size
   comparison against text.
9. The same key and version twice.

## Sequencing

Author in this order, so that each pack is useful on its own: the EU spine,
then Germany, France, the United Kingdom, then the three United States states
that matter to current clients.

Budget real time for this. It is not a coding task, and nothing in this
repository can check whether a rule is correct. It can only check that it is
cited, coherent and refuses to guess.
