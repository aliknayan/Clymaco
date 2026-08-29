import { PageHeader } from '@/components/shell/page-header';
import { Panel, PanelBar, PanelBody } from '@/components/ui/panel';
import { recentAuditEntries } from '@/features/auth/queries';
import { requireRolePage } from '@/features/auth/session';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Audit log' };

export default async function AuditLogPage() {
  const context = await requireRolePage(['PLATFORM_ADMIN', 'CONSULTANT']);
  const entries = await recentAuditEntries(context.org.id);

  return (
    <>
      <PageHeader eyebrow="Administration" title="Audit log" reference="LAST 100 ENTRIES">
        <p>
          Every create, update and delete on client data, rules, determinations and filings is
          recorded here with the actor and both states. Entries are shown for the org currently
          being acted for, which is {context.org.name}.
        </p>
      </PageHeader>

      <Panel>
        <PanelBar title="Entries" meta={`${entries.length} SHOWN`} />
        <PanelBody className="px-0 py-0">
          {entries.length === 0 ? (
            <p className="text-ink-faint px-4 py-6 text-[13px]">
              Nothing recorded for this org yet.
            </p>
          ) : (
            <table className="register">
              <thead>
                <tr>
                  <th>At (UTC)</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Object</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono whitespace-nowrap">{entry.at.toISOString()}</td>
                    <td>{entry.actorEmail ?? 'system'}</td>
                    <td className="mono">{entry.action}</td>
                    <td>{entry.objectType}</td>
                    <td className="mono">{entry.objectId}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </PanelBody>
      </Panel>
    </>
  );
}
