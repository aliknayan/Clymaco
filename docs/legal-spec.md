# Exporter EPR platform specification

Version 0.2. Structure authored by the build, not by counsel.

## Provenance, read this first

The v0.1 specification referenced by the build pack was never supplied to this
repository. This document reconstructs the parts of it that are engineering and
product design: the question set, the data model, the predicate format, the
register field set, the enumerations and the fact dictionary. Those are decisions
about software, and they are made here so the build can proceed.

It does not reconstruct law. Every cell in this document that states a threshold,
a deadline, an obligated party test or a citation is marked `TODO(operator)` and
is empty. Nothing infers them, and the seed loader in phase 4 refuses any rule
that arrives without `source_url` and `verified_on`, so no legal content can enter
the system except through the operator.

Where the operator supersedes a section, replace it and raise the version number.

## 1. The determination model

### 1.1 What is being determined

For one exporter, for each destination market, for each waste stream, for each
sales channel: who is the producer, and what falls on this exporter as a result.

The unit of output is the obligation. One obligation row per
`market_code x stream_code x channel_code`. Never one per company, because a
single exporter routinely sits on both sides of the line: obligated for goods it
lists on a marketplace itself, not obligated for the identical goods sold to an
importer of record in the same country in the same month.

### 1.2 Verdicts

| Verdict | Meaning                                                                                                                                                                         | What the client owes                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A       | Obligated. This exporter is the producer in this market, stream and channel.                                                                                                    | Registration, reporting, fees, and an authorised representative where required |
| B       | Not obligated, statutory data duty. Another party is the producer, and law obliges this exporter to supply data to them.                                                        | The data pack, on the statutory terms                                          |
| C       | Not obligated, contractual data duty. Another party is the producer, and the duty to supply data arises from the contract or the buyer's own compliance need, not from statute. | The data pack, on commercial terms                                             |
| D       | Contested. The rule set produces more than one answer, or produces none.                                                                                                        | A human determination by a consultant before anything is issued                |

Verdict D is a property of the row, not of the determination. A determination
containing D rows is still stored, still viewable and still deliverable, with
every D row carrying an open item that names the conflict. What D blocks is the
row appearing as a settled answer in a client facing PDF.

### 1.3 The obligated party

`obligated_party` names who carries the duty when the verdict is not A. It is one
of the parties in section 1.5, resolved by the rule that fired, never guessed.
Where a rule fires verdict B or C without naming a party, the row carries an open
item asking for it.

### 1.4 Streams

Clymaco's internal stream taxonomy. Which of these exist in a given market, and
on what terms, is a matter of that market's law and comes from the rule pack.

| `stream_code`    | Covers                                                                      |
| ---------------- | --------------------------------------------------------------------------- |
| `PKG_HOUSEHOLD`  | Packaging that ends up in household or household-like waste                 |
| `PKG_COMMERCIAL` | Packaging that ends up in commercial or industrial waste                    |
| `EEE`            | Electrical and electronic equipment                                         |
| `BATTERIES`      | Portable, industrial and automotive cells, including cells inside equipment |
| `TEXTILES`       | Textiles, footwear and household linen                                      |
| `SUP`            | Single use plastic items regulated separately from packaging                |

The split between `PKG_HOUSEHOLD` and `PKG_COMMERCIAL` is drawn per market by
that market's own test, not by the exporter's opinion of its customer.

### 1.5 Channels

How the goods reach the destination market. This is the field that most often
decides the verdict, so the question that establishes it is asked once per
country, never once per company.

| `channel_code`            | The exporter sells to                                                      | Typical producer                                                 |
| ------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `IMPORTER_OF_RECORD`      | A buyer established in the destination market that imports in its own name | The importer                                                     |
| `DISTRIBUTOR`             | A wholesaler or retail chain in the destination market                     | The distributor, subject to the market's brand owner test        |
| `MARKETPLACE_THIRD_PARTY` | End customers, listed on a marketplace operated by somebody else           | Varies. Several markets place a duty on the marketplace operator |
| `DIRECT_TO_CONSUMER`      | End customers, on the exporter's own site or by mail order                 | Ordinarily the exporter, which is verdict A                      |
| `PRIVATE_LABEL`           | A buyer that puts its own brand on the goods                               | Ordinarily the brand owner, not the exporter                     |
| `OTHER`                   | Anything else                                                              | Determined by a consultant                                       |

`typical producer` in that table is orientation for the reader of this document.
It is not the rule set. The rule set is the rule pack.

### 1.6 Determinism

A determination is a pure function of the fact snapshot and the ruleset version.
Given the stored `input_snapshot` and the stored `ruleset_version`, re-running a
determination produces byte identical obligations. Nothing in the evaluation path
reads the clock, the network, the database or a language model. Anything time
dependent, today's date included, enters as a fact.

### 1.7 Staleness

An obligation is flagged `stale_basis` when any rule that fired for it has a
`verified_on` older than 180 days. A stale row is shown in full internally, marked
loudly, and withheld from client facing PDFs until a consultant re-verifies the
rule and issues a new version of it.

## 2. The public diagnostic

Six stages. The target is four minutes on a phone. Plain language only: no
regulation names, no article numbers, no verdict letters, nothing that reads like
a lawyer wrote it. The exporter is a manufacturer in Tiruppur or Moradabad who has
just been asked for an EPR number by a buyer and does not know what one is.

The whole point of the stage order is that markets are established before anything
is asked per market, because stages 2 and 3 repeat per country selected.

### Stage 0. Who you are

| Id             | Question                          | Type          | Notes                                                               |
| -------------- | --------------------------------- | ------------- | ------------------------------------------------------------------- |
| `company_name` | What is the name of your company? | text          | Required                                                            |
| `country`      | Where are you based?              | single_select | Default IN. Options IN, BD, LK, VN, CN, other                       |
| `role`         | What best describes you?          | single_select | Manufacturer and exporter, trading house, brand owner, buying agent |

No email at this stage. Nothing that looks like a lead form.

### Stage 1. Where the goods go

| Id        | Question                        | Type                 | Notes                                                       |
| --------- | ------------------------------- | -------------------- | ----------------------------------------------------------- |
| `markets` | Which countries do you sell to? | country_multi_select | Required, at least one. Include the option "somewhere else" |

The country list offered is the set of markets Clymaco holds rules for, plus a
free "somewhere else in Europe" option that routes to a consultant rather than to
a verdict.

### Stage 2. Who receives the goods, per country

Repeated once for each country chosen in `markets`.

| Id              | Question                                                | Type          | Notes                                                           |
| --------------- | ------------------------------------------------------- | ------------- | --------------------------------------------------------------- |
| `channel`       | In {country}, who do you sell to?                       | single_select | Options are the channels in section 1.5, written in plain words |
| `brand_on_pack` | In {country}, whose name is on the product or the pack? | single_select | Ours, the buyer's, both, no brand at all                        |
| `volume_band`   | Roughly how much do you send to {country} in a year?    | single_select | Bands in section 2.1                                            |

### Stage 3. What you ship, per country

Repeated per country. Determines which streams are in play.

| Id                  | Question                                                          | Type          | Notes                                          |
| ------------------- | ----------------------------------------------------------------- | ------------- | ---------------------------------------------- |
| `goods`             | What do you send to {country}?                                    | multi_select  | Plain descriptions mapping to streams, see 2.2 |
| `sold_to_consumers` | Do these goods end up with ordinary shoppers, or with businesses? | single_select | Shoppers, businesses, both, not sure           |

### Stage 4. The packaging

Asked once, not per country, because packaging specification rarely varies by
destination for a single exporter. Where it does, the consultant catches it at the
determination stage.

| Id               | Question                                                   | Type          | Notes                                                                                                   |
| ---------------- | ---------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| `materials`      | What is your packaging made of?                            | multi_select  | Paper and board, plastic film, rigid plastic, wood, metal, glass, textile, mixed or laminated, not sure |
| `weights_known`  | Do you know what your packaging weighs, per unit?          | single_select | Yes to the gram, roughly, no                                                                            |
| `recycled_known` | Do you know how much recycled material is in your plastic? | single_select | Yes with a certificate, roughly, no                                                                     |
| `food_contact`   | Does any of it touch food?                                 | single_select | Yes, no, some                                                                                           |

### Stage 5. Where you stand today

| Id                       | Question                                             | Type          | Notes                                                         |
| ------------------------ | ---------------------------------------------------- | ------------- | ------------------------------------------------------------- |
| `existing_registrations` | Are you already registered anywhere for this?        | multi_select  | The market list plus "nowhere" and "not sure"                 |
| `has_ar`                 | Has anyone been appointed to act for you in Europe?  | single_select | Yes, no, not sure                                             |
| `buyer_asked`            | Has a buyer asked you for a number or a declaration? | single_select | Yes and I answered, yes and I have not answered, no           |
| `buyer_letter`           | If you have the buyer's email or letter, attach it.  | file_upload   | Optional                                                      |
| `contact_email`          | Where should the result go?                          | text          | Required, validated, and the only place an email is asked for |
| `contact_phone`          | Phone or WhatsApp, if you want us to call.           | text          | Optional                                                      |

The email is captured here, at the end, immediately before the result. Not before.

Question types in v1: `text`, `textarea`, `email`, `tel`, `single_select`,
`multi_select`, `country_multi_select`. Per country repetition is a property of a
stage, not a question type, because it is the stage that repeats and its questions
that come along. `matrix` and `file_upload` are not implemented until a
questionnaire declares one, so the engine carries no unused machinery.

### 2.1 Volume bands

Bands are for triage only. They are not thresholds, they carry no legal meaning,
and no rule may test them in place of a real tonnage.

| Value                | Label                              |
| -------------------- | ---------------------------------- |
| `lt_1_container`     | Less than a full container a year  |
| `1_to_5_containers`  | One to five containers a year      |
| `6_to_20_containers` | Six to twenty containers a year    |
| `gt_20_containers`   | More than twenty containers a year |
| `unknown`            | Not sure                           |

Real thresholds are tested against measured tonnage from phase 8, never against a
band. Any rule that needs a threshold and has only a band available produces an
open item, not a guess.

### 2.2 Goods to streams

| Answer shown to the user                       | Stream implied                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| Goods in a carton or a bag, nothing electrical | `PKG_HOUSEHOLD` or `PKG_COMMERCIAL` by stage 3 `sold_to_consumers` |
| Anything with a plug, a motor or a chip        | `EEE`                                                              |
| Anything containing a battery or a cell        | `BATTERIES`                                                        |
| Clothing, home textiles, footwear              | `TEXTILES`                                                         |
| Disposable plastic items, cups, cutlery, wipes | `SUP`                                                              |

## 3. The liability register

The authenticated view of a determination. One row per obligation, in this order.

| Column                | Source                         | Shown to         |
| --------------------- | ------------------------------ | ---------------- |
| Market                | `market_code`                  | All              |
| Stream                | `stream_code`                  | All              |
| Channel               | `channel_ref`                  | All              |
| Verdict               | `verdict`                      | Staff and client |
| Obligated party       | `obligated_party`              | Staff and client |
| Registration required | `registration_required`        | Staff and client |
| AR required           | `ar_required`, with `ar_basis` | Staff and client |
| Threshold result      | `threshold_result`             | Staff and client |
| Legal basis           | `legal_basis`                  | Staff and client |
| Source                | `source_url`                   | Staff and client |
| Verified on           | `verified_on`                  | Staff and client |
| Confidence            | `confidence`                   | Staff and client |
| Next review           | `next_review`                  | Staff            |
| Open items            | `open_items`                   | Staff and client |
| Fired rules           | `fired_rule_ids`               | Staff            |

Filterable by market, stream and verdict. Sorted by verdict severity (A, D, B, C)
then market.

The public Exposure Snapshot shows none of these columns. It shows one traffic
light and one plain sentence per country, the single largest risk named once, and
a count of registrations that appear to be missing. No citations, no rule
references, no verdict letters.

## 4. Data packs

Per market adapters, phase 9. An adapter declares its required fields, and fails
loudly when any are missing or unmapped. No adapter substitutes a default, an
average or an estimate. The field list per market is `TODO(operator)`, taken from
each scheme's own reporting template.

## 5. Evidence and measurement

Every weight that reaches a data pack traces to an evidence row: n samples, mean,
standard deviation, at least one photograph, the person who measured, the date.
Files are content addressed by SHA-256 and never overwritten. Corrections create a
new version and leave the old one in place.

## 6. Filing frequency and deadlines

`TODO(operator)`. Seeded as data, never hardcoded, one row per market, stream and
filing type, with a source and a verified-on date. The build supplies the table
shape and the calendar that reads it. It supplies no dates.

| market_code | stream_code | filing_type | frequency | statutory_due | basis_period | source_url | verified_on |
| ----------- | ----------- | ----------- | --------- | ------------- | ------------ | ---------- | ----------- |
| TODO        | TODO        | TODO        | TODO      | TODO          | TODO         | TODO       | TODO        |

Clymaco's delivery target is the statutory due date minus 45 days, and that target,
not the statutory date, drives the dashboard and the reminders.

## 7. Data model

### 7.1 Entities

`org`, `membership`, `user`, `audit_log` are phase 2 and already exist.

Phase 3 adds `diagnostic_response`. Phase 4 adds `rule`, `determination` and
`obligation`. Phases 6 to 9 add `product`, `pkg_component`, `canonical_material`,
`material_map`, `evidence`, `shipment`, `shipment_line`, `hs_sku_map`, `period`
and `data_pack`.

### 7.2 Client workspace tables

`product`: id, org_id, sku, name, hs_code, brand_owner, food_contact, status.

`pkg_component`: id, org_id, product_id, layer (primary, secondary, tertiary,
service), name, canonical_material_id, weight_mg (integer milligrams), weight_sd,
unit_count, recycled_pct, reusable, separable, measured_by, measured_on,
evidence_id, library_component_id, version.

`canonical_material`: id, family, polymer, grade, colour, coating, additive_flags,
notes. Global, owned by Clymaco, not per tenant.

`material_map`: id, canonical_material_id, market_code, stream_code, local_code,
local_label, fee_band, valid_from, valid_to, source_url, verified_on. Local codes
are `TODO(operator)` for every market.

`evidence`: id, org_id, sha256, type, captured_on, captured_by, mime, bytes.

`shipment`, `shipment_line`: as phase 8, keyed to a period and a market.

### 7.3 The rule predicate format

`rule.logic` is a JSON predicate. Three node kinds compose, and one leaf kind
tests a fact.

```json
{ "all": [ <node>, ... ] }
{ "any": [ <node>, ... ] }
{ "not": <node> }
{ "fact": "<dotted.path>", "op": "eq", "value": <json> }
```

Operators: `eq`, `neq`, `in`, `not_in`, `gt`, `gte`, `lt`, `lte`.

Rules for the evaluator, all of them enforced by tests:

1. `in` and `not_in` require an array `value`. Anything else is a rule authoring
   error and fails loudly at load, not silently at evaluation.
2. `gt`, `gte`, `lt`, `lte` require both sides to be numbers. A comparison against
   a missing or non numeric fact is not false, it is `unknown`.
3. A missing fact yields `unknown`, never `false`. `unknown` propagates: `all`
   with an `unknown` member and no `false` member is `unknown`, `any` with an
   `unknown` member and no `true` member is `unknown`, `not unknown` is `unknown`.
4. A rule that evaluates to `unknown` does not fire. It records an open item
   naming the facts it needed and did not get. Silence about a missing fact is
   how a wrong verdict reaches a client.
5. An empty `all` is `true`, an empty `any` is `false`, per the usual convention,
   and both are rejected at load as almost certainly an authoring mistake.

Example, showing the shape only. The market code is deliberately fictional so this
can never be mistaken for law:

```json
{
  "id": "xx-example-producer-c",
  "market_code": "XX-EXAMPLE",
  "stream_code": "PKG_HOUSEHOLD",
  "rule_type": "producer_test",
  "logic": {
    "all": [
      { "fact": "scope.channel", "op": "in", "value": ["IMPORTER_OF_RECORD", "DISTRIBUTOR"] },
      { "fact": "org.established_in_market", "op": "eq", "value": false }
    ]
  },
  "effect": {
    "verdict": "C",
    "obligated_party": "IMPORTER",
    "registration_required": false,
    "ar_required": false
  },
  "legal_ref": "TODO(operator)",
  "source_url": "TODO(operator)",
  "verified_on": "TODO(operator)",
  "confidence": "low",
  "version": 1
}
```

The real rule pack is empty. `seed/rules/README.md` carries the authoring format
and the column layout for a spreadsheet export.

### 7.4 Rule types

| `rule_type`      | Decides                                           | Effect fields it may set     |
| ---------------- | ------------------------------------------------- | ---------------------------- |
| `producer_test`  | Who the producer is, and therefore the verdict    | `verdict`, `obligated_party` |
| `registration`   | Whether registration is required                  | `registration_required`      |
| `ar_requirement` | Whether an authorised representative is required  | `ar_required`, `ar_basis`    |
| `threshold`      | Whether a volume or turnover threshold is crossed | `threshold_result`           |
| `data_duty`      | The nature of the duty to supply data             | `verdict` limited to B or C  |

Exactly one `producer_test` may fire per scope. Two that fire with different
verdicts produce verdict D, both rule ids in `fired_rule_ids`, and an open item
that names the conflict. Never a silent pick, never a precedence order that
quietly favours one authority over another.

### 7.5 Fact namespace

Facts are a flat object with dotted keys, built per scope, where a scope is one
`market x stream x channel` candidate. The full dictionary lives in
`docs/facts.md`, generated from the extractor and kept in step by a test.

| Prefix        | Holds                                                                  |
| ------------- | ---------------------------------------------------------------------- |
| `org.*`       | The exporter: country, establishment, role, registrations held         |
| `scope.*`     | The candidate obligation: market, stream, channel, brand position      |
| `volume.*`    | Bands from the diagnostic, measured tonnage from phase 8               |
| `packaging.*` | Materials present, weights known, recycled content known, food contact |
| `today.*`     | The evaluation date, passed in, never read from the clock              |

## 8. What this document does not contain

Listed so nobody mistakes an absence for a decision.

1. Any threshold, in any market.
2. Any filing deadline or frequency.
3. Any obligated party test for any real jurisdiction.
4. Any citation, legal reference or source URL.
5. Any local material code or fee band.
6. Any list of which streams are regulated in which market.

Each of those is authored by the operator, with a source and a verified-on date,
and enters the system as seed data. The build refuses to load a rule without one.
