import { FACT_SPECS } from './facts';

const ORIGIN_NOTES: Record<string, string> = {
  diagnostic: 'Answered in the public diagnostic.',
  profile:
    'From the full client profile. Absent from a diagnostic, so a rule needing it returns unknown.',
  measured: 'Computed from imported shipments and a closed period, phase 8.',
  runtime: 'Supplied by the caller at evaluation time.',
};

/**
 * Renders docs/facts.md from the fact dictionary. The document is generated so
 * that it cannot drift from the code a rule is validated against, and a test
 * fails if the checked in file is out of step.
 */
export function renderFactsDoc(): string {
  const lines: string[] = [];

  lines.push('# Fact dictionary');
  lines.push('');
  lines.push('Generated from `src/features/determination/facts.ts`. Do not edit by hand,');
  lines.push('run `pnpm docs:facts`.');
  lines.push('');
  lines.push('These are the only keys a rule may read. A rule referring to anything else does');
  lines.push('not load, so a typo in a spreadsheet cannot become a rule that silently never');
  lines.push('fires.');
  lines.push('');
  lines.push('A key that is absent, or null, is **unknown**, never false. A rule that reads an');
  lines.push('unknown fact does not fire, and the obligation records what was missing.');
  lines.push('');

  const origins = ['diagnostic', 'profile', 'measured', 'runtime'] as const;
  for (const origin of origins) {
    const specs = FACT_SPECS.filter((spec) => spec.origin === origin);
    if (specs.length === 0) continue;

    lines.push(`## ${origin}`);
    lines.push('');
    lines.push(ORIGIN_NOTES[origin] ?? '');
    lines.push('');
    lines.push('| Key | Type | Values | Meaning |');
    lines.push('|---|---|---|---|');
    for (const spec of specs) {
      const values = spec.values ? spec.values.map((value) => `\`${value}\``).join(', ') : 'any';
      lines.push(`| \`${spec.key}\` | ${spec.type} | ${values} | ${spec.description} |`);
    }
    lines.push('');
  }

  lines.push('## Facts a threshold may not read');
  lines.push('');
  lines.push('`volume.band` is triage. A threshold rule tested against it does not load. A');
  lines.push('threshold is tested against measured tonnage or it is not tested.');
  lines.push('');

  return lines.join('\n');
}
