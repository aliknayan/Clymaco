import { writeFileSync } from 'node:fs';
import { renderFactsDoc } from '../src/features/determination/facts-doc';

writeFileSync(new URL('../docs/facts.md', import.meta.url), renderFactsDoc(), 'utf8');
console.log('wrote docs/facts.md');
