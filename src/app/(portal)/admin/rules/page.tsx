import { PageHeader } from '@/components/shell/page-header';
import { Panel, PanelBar, PanelBody } from '@/components/ui/panel';
import { StatusDot } from '@/components/ui/status-dot';
import { requireRolePage } from '@/features/auth/session';
import { listRules, listRulesets } from '@/features/determination/queries';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Rules' };

/** Past this, a rule wants re-reading. */
const REVIEW_DAYS = 90;
/** Past this, an obligation built on the rule is withheld from client documents. */
const STALE_DAYS = 180;

export default async function RulesPage() {
  await requireRolePage(['PLATFORM_ADMIN', 'CONSULTANT']);

  const now = new Date();
  const [rules, rulesets] = await Promise.all([listRules(now), listRulesets()]);

  const stale = rules.filter((rule) => rule.daysSinceVerified > STALE_DAYS);
  const due = rules.filter(
    (rule) => rule.daysSinceVerified > REVIEW_DAYS && rule.daysSinceVerified <= STALE_DAYS,
  );

  return (
    <>
      <PageHeader eyebrow="Administration" title="Rules" reference={`${rules.length} LOADED`}>
        <p>
          Every rule carries a citation, a source and the date it was last read. Nothing loads
          without them. Rules are append only, so an edit is a new version and the old one stays
          exactly as it was applied.
        </p>
      </PageHeader>

      {rules.length === 0 ? (
        <Panel className="border-amber mb-6 border-l-2">
          <PanelBar title="The rule pack is empty" meta="NO DETERMINATION IS POSSIBLE" />
          <PanelBody>
            <p>
              No rules are loaded, so every obligation the engine produces comes out as verdict D
              with an open item saying the pack does not cover it. That is the correct behaviour,
              and it is not a substitute for a rule pack.
            </p>
            <p className="text-ink-muted mt-3 text-[13px]">
              Author the pack as described in <span className="mono">seed/rules/README.md</span>,
              then run <span className="mono">pnpm db:seed</span>. Nothing in this repository can
              tell you whether a rule is correct, only that it is cited and coherent.
            </p>
          </PanelBody>
        </Panel>
      ) : null}

      {stale.length > 0 ? (
        <Panel className="border-red mb-6 border-l-2">
          <PanelBar title="Stale basis" meta={`${stale.length} RULES`} />
          <PanelBody>
            <p>
              These were last verified more than {STALE_DAYS} days ago. Any obligation resting on
              one is flagged and is withheld from client facing documents until it is re-read and a
              new version issued.
            </p>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel className="mb-6">
        <PanelBar
          title="Loaded rules"
          meta={`${due.length} DUE FOR REVIEW / ${stale.length} STALE`}
        />
        <PanelBody className="px-0 py-0">
          {rules.length === 0 ? (
            <p className="text-ink-faint px-4 py-6 text-[13px]">Nothing loaded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="register">
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Market</th>
                    <th>Stream</th>
                    <th>Type</th>
                    <th>Basis</th>
                    <th>Verified</th>
                    <th>Age</th>
                    <th>Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => {
                    const tone =
                      rule.daysSinceVerified > STALE_DAYS
                        ? 'alert'
                        : rule.daysSinceVerified > REVIEW_DAYS
                          ? 'warn'
                          : 'ok';
                    return (
                      <tr key={rule.id}>
                        <td className="mono whitespace-nowrap">
                          <StatusDot status={tone} className="mr-2 translate-y-[-1px]" />
                          {rule.key} v{rule.version}
                          {rule.supersededBy ? (
                            <span className="text-ink-faint"> superseded</span>
                          ) : null}
                        </td>
                        <td className="mono">{rule.marketCode}</td>
                        <td className="mono">{rule.streamCode}</td>
                        <td>{rule.ruleType}</td>
                        <td className="max-w-[28ch]">
                          <a
                            className="text-house underline"
                            href={rule.sourceUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {rule.legalRef}
                          </a>
                        </td>
                        <td className="mono whitespace-nowrap">{rule.verifiedOn}</td>
                        <td className="mono whitespace-nowrap">{rule.daysSinceVerified} d</td>
                        <td>{rule.confidence}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBar title="Published rulesets" meta="WHAT A DETERMINATION PINS TO" />
        <PanelBody className="px-0 py-0">
          {rulesets.length === 0 ? (
            <p className="text-ink-faint px-4 py-6 text-[13px]">None published.</p>
          ) : (
            <table className="register">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Rules</th>
                  <th>Note</th>
                  <th>Published</th>
                </tr>
              </thead>
              <tbody>
                {rulesets.map((ruleset) => (
                  <tr key={ruleset.version}>
                    <td className="mono">{ruleset.version}</td>
                    <td className="mono">
                      {Array.isArray(ruleset.ruleIds) ? ruleset.ruleIds.length : 0}
                    </td>
                    <td>{ruleset.note ?? ''}</td>
                    <td className="mono whitespace-nowrap">
                      {ruleset.publishedAt.toISOString().slice(0, 10)}
                    </td>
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
