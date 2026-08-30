import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderFactsDoc } from '@/features/determination/facts-doc';
import { FACT_SPECS } from '@/features/determination/facts';

describe('docs/facts.md', () => {
  const checkedIn = readFileSync(new URL('../docs/facts.md', import.meta.url), 'utf8');

  it('is in step with the fact dictionary', () => {
    expect(checkedIn).toBe(renderFactsDoc());
  });

  it('documents every key the engine can read', () => {
    for (const spec of FACT_SPECS) {
      expect(checkedIn).toContain(`\`${spec.key}\``);
    }
  });
});
