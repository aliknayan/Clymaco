import type { Facts, FactValue } from './predicate';

export const STREAM_CODES = [
  'PKG_HOUSEHOLD',
  'PKG_COMMERCIAL',
  'EEE',
  'BATTERIES',
  'TEXTILES',
  'SUP',
] as const;
export type StreamCode = (typeof STREAM_CODES)[number];

export const CHANNEL_CODES = [
  'IMPORTER_OF_RECORD',
  'DISTRIBUTOR',
  'MARKETPLACE_THIRD_PARTY',
  'DIRECT_TO_CONSUMER',
  'PRIVATE_LABEL',
  'OTHER',
] as const;
export type ChannelCode = (typeof CHANNEL_CODES)[number];

export const VERDICTS = ['A', 'B', 'C', 'D'] as const;
export type Verdict = (typeof VERDICTS)[number];

export type FactSpec = {
  key: string;
  type: 'string' | 'number' | 'boolean' | 'string[]' | 'date';
  /** Where the value comes from. Facts marked profile are absent from a diagnostic. */
  origin: 'diagnostic' | 'profile' | 'measured' | 'runtime';
  values?: readonly string[];
  description: string;
};

/**
 * The fact dictionary. Every key the rule engine can read is declared here, and
 * `docs/facts.md` is generated from it. A rule referring to a key that is not on
 * this list fails to load, so a typo in a spreadsheet cannot quietly produce a
 * rule that never fires.
 */
export const FACT_SPECS: readonly FactSpec[] = [
  {
    key: 'org.country',
    type: 'string',
    origin: 'diagnostic',
    values: ['IN', 'BD', 'LK', 'VN', 'CN', 'OTHER'],
    description: 'Where the exporter is based, as answered.',
  },
  {
    key: 'org.role',
    type: 'string',
    origin: 'diagnostic',
    values: ['MANUFACTURER_EXPORTER', 'TRADING_HOUSE', 'BRAND_OWNER', 'BUYING_AGENT'],
    description: 'How the exporter describes its own business.',
  },
  {
    key: 'org.registrations',
    type: 'string[]',
    origin: 'diagnostic',
    description: 'Markets where the exporter says it already holds a registration.',
  },
  {
    key: 'org.has_ar',
    type: 'string',
    origin: 'diagnostic',
    values: ['YES', 'NO', 'UNKNOWN'],
    description: 'Whether anyone has been appointed to act for the exporter in Europe.',
  },
  {
    key: 'org.established_in_market',
    type: 'boolean',
    origin: 'profile',
    description:
      'Whether the exporter has an establishment in the market of the scope. Never derived from the country it is based in, because a subsidiary is invisible to that inference. Absent from a diagnostic, so a rule needing it returns unknown and says so.',
  },
  {
    key: 'scope.market',
    type: 'string',
    origin: 'diagnostic',
    description: 'Market code of the obligation being evaluated.',
  },
  {
    key: 'scope.stream',
    type: 'string',
    origin: 'diagnostic',
    values: STREAM_CODES,
    description: 'Waste stream of the obligation being evaluated.',
  },
  {
    key: 'scope.channel',
    type: 'string',
    origin: 'diagnostic',
    values: CHANNEL_CODES,
    description: 'How the goods reach the market. Usually the fact that decides the verdict.',
  },
  {
    key: 'scope.brand_on_pack',
    type: 'string',
    origin: 'diagnostic',
    values: ['OURS', 'BUYERS', 'BOTH', 'NONE'],
    description: 'Whose name appears on the product or the pack in this market.',
  },
  {
    key: 'scope.sold_to',
    type: 'string',
    origin: 'diagnostic',
    values: ['CONSUMERS', 'BUSINESSES', 'BOTH', 'UNKNOWN'],
    description: 'Whether the goods end up with households or with businesses.',
  },
  {
    key: 'volume.band',
    type: 'string',
    origin: 'diagnostic',
    values: [
      'lt_1_container',
      '1_to_5_containers',
      '6_to_20_containers',
      'gt_20_containers',
      'unknown',
    ],
    description:
      'Rough annual volume, for triage only. A threshold rule may not read this, and the loader refuses one that does.',
  },
  {
    key: 'volume.tonnes',
    type: 'number',
    origin: 'measured',
    description:
      'Measured tonnage for the scope and the period, from phase 8. Absent until shipments are imported and a period is closed.',
  },
  {
    key: 'packaging.materials',
    type: 'string[]',
    origin: 'diagnostic',
    description: 'Packaging materials the exporter says it uses.',
  },
  {
    key: 'packaging.weights_known',
    type: 'string',
    origin: 'diagnostic',
    values: ['TO_THE_GRAM', 'ROUGHLY', 'NO'],
    description: 'How well the exporter knows its packaging weights.',
  },
  {
    key: 'packaging.recycled_known',
    type: 'string',
    origin: 'diagnostic',
    values: ['CERTIFIED', 'ROUGHLY', 'NO'],
    description: 'Whether recycled content in plastic is known, and whether it is certified.',
  },
  {
    key: 'packaging.food_contact',
    type: 'string',
    origin: 'diagnostic',
    values: ['YES', 'SOME', 'NO'],
    description: 'Whether any packaging touches food.',
  },
  {
    key: 'today.date',
    type: 'date',
    origin: 'runtime',
    description:
      'The evaluation date, as an ISO date string, passed in by the caller. Nothing in the engine reads a clock.',
  },
];

export const FACT_KEYS: readonly string[] = FACT_SPECS.map((spec) => spec.key);

const factIndex = new Map(FACT_SPECS.map((spec) => [spec.key, spec]));

export function factSpec(key: string): FactSpec | undefined {
  return factIndex.get(key);
}

export function isKnownFact(key: string): boolean {
  return factIndex.has(key);
}

/** Facts that a threshold must never be tested against. */
export const NON_THRESHOLD_FACTS: readonly string[] = ['volume.band'];

export type { Facts, FactValue };
