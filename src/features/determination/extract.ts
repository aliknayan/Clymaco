import type { Answers } from '@/features/diagnostic/types';
import {
  type ChannelCode,
  type Facts,
  type StreamCode,
  CHANNEL_CODES,
  STREAM_CODES,
} from './facts';

/** One candidate obligation, with the facts that decide it. */
export type Scope = {
  marketCode: string;
  streamCode: StreamCode;
  channelCode: ChannelCode;
  facts: Facts;
  /** Notes raised while extracting, carried into the obligation. */
  openItems: string[];
};

export type FactBundle = {
  /** ISO date the facts were extracted for. Passed in, never read from a clock. */
  evaluatedOn: string;
  scopes: Scope[];
};

function asArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function isChannel(value: string | null): value is ChannelCode {
  return value !== null && (CHANNEL_CODES as readonly string[]).includes(value);
}

/**
 * Which streams a market is a candidate for.
 *
 * This is triage, not law. A candidate scope carries no obligation by itself:
 * it exists so that a rule has somewhere to fire, and a market with no rule
 * covering it comes out as verdict D rather than as silence. Generating one
 * candidate too many costs an open item. Generating one too few loses a
 * liability altogether, so the split is deliberately generous.
 */
export function streamsFor(goods: string[], soldTo: string | null): StreamCode[] {
  const streams = new Set<StreamCode>();

  if (goods.length > 0) {
    // Everything ships in packaging, which is a physical fact, not a legal one.
    if (soldTo === 'CONSUMERS') streams.add('PKG_HOUSEHOLD');
    else if (soldTo === 'BUSINESSES') streams.add('PKG_COMMERCIAL');
    else {
      streams.add('PKG_HOUSEHOLD');
      streams.add('PKG_COMMERCIAL');
    }
  }

  if (goods.includes('ELECTRICAL')) streams.add('EEE');
  if (goods.includes('BATTERY')) streams.add('BATTERIES');
  if (goods.includes('TEXTILE')) streams.add('TEXTILES');
  if (goods.includes('SINGLE_USE_PLASTIC')) streams.add('SUP');

  return STREAM_CODES.filter((code) => streams.has(code));
}

/**
 * Turns a diagnostic response into the flat facts the rule engine reads.
 *
 * Pure, and deliberately conservative: an answer that was not given becomes an
 * absent fact, never a default. `org.established_in_market` is not inferred from
 * the country the exporter is based in, because an overseas subsidiary would
 * make that inference wrong in exactly the cases that matter most.
 */
export function extractFactsFromDiagnostic(answers: Answers, evaluatedOn: string): FactBundle {
  const globalFacts: Facts = {};

  const country = asString(answers['country']);
  if (country) globalFacts['org.country'] = country;

  const role = asString(answers['role']);
  if (role) globalFacts['org.role'] = role;

  const registrations = asArray(answers['existing_registrations']);
  if (registrations.length > 0) globalFacts['org.registrations'] = registrations;

  const hasAr = asString(answers['has_ar']);
  if (hasAr) globalFacts['org.has_ar'] = hasAr;

  const materials = asArray(answers['materials']);
  if (materials.length > 0) globalFacts['packaging.materials'] = materials;

  for (const [answerKey, factKey] of [
    ['weights_known', 'packaging.weights_known'],
    ['recycled_known', 'packaging.recycled_known'],
    ['food_contact', 'packaging.food_contact'],
  ] as const) {
    const value = asString(answers[answerKey]);
    if (value) globalFacts[factKey] = value;
  }

  globalFacts['today.date'] = evaluatedOn;

  const scopes: Scope[] = [];

  for (const marketCode of asArray(answers['markets'])) {
    const channel = asString(answers[`channel@${marketCode}`]);
    const soldTo = asString(answers[`sold_to_consumers@${marketCode}`]);
    const goods = asArray(answers[`goods@${marketCode}`]);
    const brand = asString(answers[`brand_on_pack@${marketCode}`]);
    const band = asString(answers[`volume_band@${marketCode}`]);

    const openItems: string[] = [];
    if (!isChannel(channel)) {
      openItems.push(`How the goods reach ${marketCode} was not established.`);
    }
    if (soldTo === 'BOTH' || soldTo === 'UNKNOWN' || soldTo === null) {
      openItems.push(
        `Whether ${marketCode} sales end up with households or with businesses is not confirmed, so both are carried.`,
      );
    }

    for (const streamCode of streamsFor(goods, soldTo)) {
      const facts: Facts = {
        ...globalFacts,
        'scope.market': marketCode,
        'scope.stream': streamCode,
      };
      if (isChannel(channel)) facts['scope.channel'] = channel;
      if (brand) facts['scope.brand_on_pack'] = brand;
      if (soldTo) facts['scope.sold_to'] = soldTo;
      if (band) facts['volume.band'] = band;

      scopes.push({
        marketCode,
        streamCode,
        channelCode: isChannel(channel) ? channel : 'OTHER',
        facts,
        openItems: [...openItems],
      });
    }
  }

  // Ordered by market, then by the canonical stream order rather than
  // alphabetically, so a register reads packaging first and then the rest.
  scopes.sort(
    (left, right) =>
      left.marketCode.localeCompare(right.marketCode) ||
      STREAM_CODES.indexOf(left.streamCode) - STREAM_CODES.indexOf(right.streamCode) ||
      left.channelCode.localeCompare(right.channelCode),
  );

  return { evaluatedOn, scopes };
}
