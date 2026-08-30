import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');

/**
 * The palette is fixed by CLAUDE.md. This test exists so a later phase cannot
 * quietly drift the house colours while restyling a screen.
 */
const mandated: Record<string, string> = {
  '--color-paper': '#e6e9e2',
  '--color-ink': '#0f231c',
  '--color-house': '#1a7a54',
  '--color-house-deep': '#0f3d2e',
  '--color-amber': '#b4741a',
  '--color-red': '#8c2f1e',
};

describe('design tokens', () => {
  for (const [token, value] of Object.entries(mandated)) {
    it(`defines ${token} as ${value}`, () => {
      expect(css).toContain(`${token}: ${value};`);
    });
  }

  it('keeps every radius square', () => {
    const radii = [...css.matchAll(/--radius-[a-z]+:\s*([^;]+);/g)].map((m) => m[1]?.trim());
    expect(radii.length).toBeGreaterThan(0);
    for (const radius of radii) expect(radius).toBe('0px');
  });
});
