import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const scanned = ['src', 'seed', 'docs'];
const skipDirs = new Set(['node_modules', '.next', '.git', 'drizzle']);
const extensions = ['.ts', '.tsx', '.css', '.md', '.json'];

function walk(dir: string, out: string[] = []): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (skipDirs.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (extensions.some((ext) => full.endsWith(ext))) out.push(full);
  }
  return out;
}

/**
 * CLAUDE.md rule 7: no em dashes anywhere in user-facing copy, and the
 * cheapest way to hold that line is to ban the character from the source.
 */
describe('house copy', () => {
  it('contains no em dash or en dash', () => {
    const offenders: string[] = [];
    for (const file of scanned.flatMap((dir) => walk(join(root, dir)))) {
      const text = readFileSync(file, 'utf8');
      text.split('\n').forEach((line, index) => {
        if (line.includes('—') || line.includes('–')) {
          offenders.push(`${file.replace(root, '')}:${index + 1}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
