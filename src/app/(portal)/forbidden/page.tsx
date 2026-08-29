import { PageHeader } from '@/components/shell/page-header';
import { Panel, PanelBody } from '@/components/ui/panel';

export const metadata = { title: 'Not permitted' };

export default function ForbiddenPage() {
  return (
    <>
      <PageHeader eyebrow="Access" title="Not permitted" reference="REF 403" />
      <Panel>
        <PanelBody>
          <p>
            Your role does not cover that screen. If you believe it should, ask your Clymaco
            consultant to change your access rather than signing in as somebody else.
          </p>
        </PanelBody>
      </Panel>
    </>
  );
}
