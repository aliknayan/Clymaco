import { describe, expect, it } from 'vitest';
import { extractFactsFromDiagnostic, streamsFor } from './extract';
import type { Answers } from '@/features/diagnostic/types';

const TODAY = '2026-08-30';

const answers: Answers = {
  company_name: 'Alpha Exports',
  country: 'IN',
  role: 'MANUFACTURER_EXPORTER',
  markets: ['DE', 'GB'],
  'channel@DE': 'IMPORTER_OF_RECORD',
  'brand_on_pack@DE': 'BUYERS',
  'volume_band@DE': '1_to_5_containers',
  'goods@DE': ['PACKAGED_GOODS'],
  'sold_to_consumers@DE': 'CONSUMERS',
  'channel@GB': 'DIRECT_TO_CONSUMER',
  'brand_on_pack@GB': 'OURS',
  'volume_band@GB': 'lt_1_container',
  'goods@GB': ['PACKAGED_GOODS', 'ELECTRICAL', 'BATTERY'],
  'sold_to_consumers@GB': 'BOTH',
  materials: ['PAPER_BOARD', 'PLASTIC_FILM'],
  weights_known: 'ROUGHLY',
  recycled_known: 'NO',
  food_contact: 'NO',
  existing_registrations: ['NOWHERE'],
  has_ar: 'NO',
  contact_email: 'exports@alpha.example',
};

describe('candidate scopes', () => {
  const bundle = extractFactsFromDiagnostic(answers, TODAY);

  it('produces one scope per market and stream', () => {
    expect(bundle.scopes.map((scope) => `${scope.marketCode}/${scope.streamCode}`)).toEqual([
      'DE/PKG_HOUSEHOLD',
      'GB/PKG_HOUSEHOLD',
      'GB/PKG_COMMERCIAL',
      'GB/EEE',
      'GB/BATTERIES',
    ]);
  });

  it('carries both packaging streams when the customer is not sure who buys', () => {
    const gb = bundle.scopes.filter((scope) => scope.marketCode === 'GB');
    expect(gb.some((scope) => scope.streamCode === 'PKG_HOUSEHOLD')).toBe(true);
    expect(gb.some((scope) => scope.streamCode === 'PKG_COMMERCIAL')).toBe(true);
    expect(gb[0]?.openItems.join(' ')).toContain('not confirmed');
  });

  it('puts the per country answers on the right scope', () => {
    const de = bundle.scopes.find((scope) => scope.marketCode === 'DE');
    const gb = bundle.scopes.find((scope) => scope.marketCode === 'GB');
    expect(de?.facts['scope.channel']).toBe('IMPORTER_OF_RECORD');
    expect(de?.facts['scope.brand_on_pack']).toBe('BUYERS');
    expect(gb?.facts['scope.channel']).toBe('DIRECT_TO_CONSUMER');
    expect(gb?.facts['scope.brand_on_pack']).toBe('OURS');
  });

  it('shares the answers that were asked once', () => {
    for (const scope of bundle.scopes) {
      expect(scope.facts['org.country']).toBe('IN');
      expect(scope.facts['packaging.materials']).toEqual(['PAPER_BOARD', 'PLASTIC_FILM']);
      expect(scope.facts['today.date']).toBe(TODAY);
    }
  });
});

describe('what the extractor refuses to invent', () => {
  it('does not infer establishment abroad from the country the exporter is based in', () => {
    const bundle = extractFactsFromDiagnostic(answers, TODAY);
    for (const scope of bundle.scopes) {
      expect(scope.facts['org.established_in_market']).toBeUndefined();
    }
  });

  it('leaves an unanswered question absent rather than defaulting it', () => {
    const sparse: Answers = { markets: ['DE'], 'goods@DE': ['PACKAGED_GOODS'] };
    const bundle = extractFactsFromDiagnostic(sparse, TODAY);
    const scope = bundle.scopes[0];
    expect(scope?.facts['scope.channel']).toBeUndefined();
    expect(scope?.facts['org.country']).toBeUndefined();
    expect(scope?.openItems.join(' ')).toContain('How the goods reach DE');
  });

  it('reads the evaluation date from its argument, never from a clock', () => {
    const first = extractFactsFromDiagnostic(answers, '2020-01-01');
    expect(first.evaluatedOn).toBe('2020-01-01');
    expect(first.scopes[0]?.facts['today.date']).toBe('2020-01-01');
  });
});

describe('stream candidates', () => {
  it('is generous, because a missing candidate loses a liability', () => {
    expect(streamsFor(['PACKAGED_GOODS'], 'CONSUMERS')).toEqual(['PKG_HOUSEHOLD']);
    expect(streamsFor(['PACKAGED_GOODS'], 'BUSINESSES')).toEqual(['PKG_COMMERCIAL']);
    expect(streamsFor(['PACKAGED_GOODS'], null)).toEqual(['PKG_HOUSEHOLD', 'PKG_COMMERCIAL']);
  });

  it('adds the stream for each kind of goods', () => {
    expect(streamsFor(['ELECTRICAL', 'BATTERY'], 'CONSUMERS')).toEqual([
      'PKG_HOUSEHOLD',
      'EEE',
      'BATTERIES',
    ]);
    expect(streamsFor(['TEXTILE'], 'CONSUMERS')).toEqual(['PKG_HOUSEHOLD', 'TEXTILES']);
    expect(streamsFor(['SINGLE_USE_PLASTIC'], 'BUSINESSES')).toEqual(['PKG_COMMERCIAL', 'SUP']);
  });

  it('produces nothing when nothing is shipped', () => {
    expect(streamsFor([], 'CONSUMERS')).toEqual([]);
  });
});
