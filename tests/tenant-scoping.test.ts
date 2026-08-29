import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const featuresDir = new URL('../src/features', import.meta.url).pathname;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(full) && !/\.test\.tsx?$/.test(full)) out.push(full);
  }
  return out;
}

/**
 * CLAUDE.md rule 4. Client data is read through TenantDb, which injects the org
 * predicate. A feature file may still reach for the raw client, because the
 * rule table, the material taxonomy and membership resolution are genuinely not
 * org scoped, but it has to say so: the annotation is the review trigger.
 */
describe('tenant scoping', () => {
  const files = walk(featuresDir);

  it('finds feature files to check', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('requires a @cross-org justification wherever the raw client is imported', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      const importsRawClient = /from '@\/lib\/db'/.test(source);
      if (importsRawClient && !source.includes('@cross-org')) {
        offenders.push(file.slice(file.indexOf('src/')));
      }
    }
    expect(offenders).toEqual([]);
  });
});
