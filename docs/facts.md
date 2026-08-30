# Fact dictionary

Generated from `src/features/determination/facts.ts`. Do not edit by hand,
run `pnpm docs:facts`.

These are the only keys a rule may read. A rule referring to anything else does
not load, so a typo in a spreadsheet cannot become a rule that silently never
fires.

A key that is absent, or null, is **unknown**, never false. A rule that reads an
unknown fact does not fire, and the obligation records what was missing.

## diagnostic

Answered in the public diagnostic.

| Key | Type | Values | Meaning |
|---|---|---|---|
| `org.country` | string | `IN`, `BD`, `LK`, `VN`, `CN`, `OTHER` | Where the exporter is based, as answered. |
| `org.role` | string | `MANUFACTURER_EXPORTER`, `TRADING_HOUSE`, `BRAND_OWNER`, `BUYING_AGENT` | How the exporter describes its own business. |
| `org.registrations` | string[] | any | Markets where the exporter says it already holds a registration. |
| `org.has_ar` | string | `YES`, `NO`, `UNKNOWN` | Whether anyone has been appointed to act for the exporter in Europe. |
| `scope.market` | string | any | Market code of the obligation being evaluated. |
| `scope.stream` | string | `PKG_HOUSEHOLD`, `PKG_COMMERCIAL`, `EEE`, `BATTERIES`, `TEXTILES`, `SUP` | Waste stream of the obligation being evaluated. |
| `scope.channel` | string | `IMPORTER_OF_RECORD`, `DISTRIBUTOR`, `MARKETPLACE_THIRD_PARTY`, `DIRECT_TO_CONSUMER`, `PRIVATE_LABEL`, `OTHER` | How the goods reach the market. Usually the fact that decides the verdict. |
| `scope.brand_on_pack` | string | `OURS`, `BUYERS`, `BOTH`, `NONE` | Whose name appears on the product or the pack in this market. |
| `scope.sold_to` | string | `CONSUMERS`, `BUSINESSES`, `BOTH`, `UNKNOWN` | Whether the goods end up with households or with businesses. |
| `volume.band` | string | `lt_1_container`, `1_to_5_containers`, `6_to_20_containers`, `gt_20_containers`, `unknown` | Rough annual volume, for triage only. A threshold rule may not read this, and the loader refuses one that does. |
| `packaging.materials` | string[] | any | Packaging materials the exporter says it uses. |
| `packaging.weights_known` | string | `TO_THE_GRAM`, `ROUGHLY`, `NO` | How well the exporter knows its packaging weights. |
| `packaging.recycled_known` | string | `CERTIFIED`, `ROUGHLY`, `NO` | Whether recycled content in plastic is known, and whether it is certified. |
| `packaging.food_contact` | string | `YES`, `SOME`, `NO` | Whether any packaging touches food. |

## profile

From the full client profile. Absent from a diagnostic, so a rule needing it returns unknown.

| Key | Type | Values | Meaning |
|---|---|---|---|
| `org.established_in_market` | boolean | any | Whether the exporter has an establishment in the market of the scope. Never derived from the country it is based in, because a subsidiary is invisible to that inference. Absent from a diagnostic, so a rule needing it returns unknown and says so. |

## measured

Computed from imported shipments and a closed period, phase 8.

| Key | Type | Values | Meaning |
|---|---|---|---|
| `volume.tonnes` | number | any | Measured tonnage for the scope and the period, from phase 8. Absent until shipments are imported and a period is closed. |

## runtime

Supplied by the caller at evaluation time.

| Key | Type | Values | Meaning |
|---|---|---|---|
| `today.date` | date | any | The evaluation date, as an ISO date string, passed in by the caller. Nothing in the engine reads a clock. |

## Facts a threshold may not read

`volume.band` is triage. A threshold rule tested against it does not load. A
threshold is tested against measured tonnage or it is not tested.
