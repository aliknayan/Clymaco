import { PageHeader } from '@/components/shell/page-header';
import { Panel, PanelBar, PanelBody } from '@/components/ui/panel';
import { StatusDot } from '@/components/ui/status-dot';
import { requireSession } from '@/features/auth/session';

export const dynamic = 'force-dynamic';

const buildStatus = [
  { phase: '01', name: 'Bootstrap and skeleton', state: 'complete' as const },
  { phase: '02', name: 'Auth, tenancy, roles, audit', state: 'complete' as const },
  { phase: '03', name: 'Questionnaire engine', state: 'complete' as const },
  { phase: '04', name: 'Determination engine', state: 'complete' as const },
  { phase: '05', name: 'Results, snapshot, report PDF', state: 'next' as const },
];

const stateTone = { complete: 'ok', next: 'warn', blocked: 'idle' } as const;

export default async function DashboardPage() {
  const context = await requireSession();

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        reference={`REF ${context.org.id.slice(0, 8).toUpperCase()}`}
      >
        <p>
          Acting for <span className="font-semibold">{context.org.name}</span> as{' '}
          <span className="mono">{context.role}</span>. Nothing here reports a compliance position
          until the rule engine and its rule pack exist.
        </p>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelBar title="Build status" meta="PHASES 01 TO 05" />
          <PanelBody>
            <ul>
              {buildStatus.map((row) => (
                <li key={row.phase} className="figrow">
                  <StatusDot status={stateTone[row.state]} className="translate-y-[-2px]" />
                  <span className="mono">{row.phase}</span>
                  <span>{row.name}</span>
                  <span className="leader" />
                  <span className="value text-ink-faint">{row.state}</span>
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelBar title="Open items" meta="OPERATOR INPUT REQUIRED" />
          <PanelBody>
            <ul className="text-ink-muted list-inside list-disc space-y-1.5">
              <li>
                <span className="text-ink">The rule pack is empty.</span> Until it is authored,
                every obligation comes out as verdict D saying the pack does not cover it. See
                seed/rules/README.md.
              </li>
              <li>Filing frequencies and deadlines, per market and stream, with sources.</li>
              <li>Local material codes and fee bands per market.</li>
              <li>Connection strings and API keys for Neon, Resend, R2 and Sentry.</li>
            </ul>
          </PanelBody>
        </Panel>
      </div>
    </>
  );
}
