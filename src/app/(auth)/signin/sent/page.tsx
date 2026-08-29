import { Panel, PanelBar, PanelBody } from '@/components/ui/panel';

export const metadata = { title: 'Check your email' };

export default function VerifyRequestPage() {
  return (
    <Panel>
      <PanelBar title="Check your email" meta="LINK SENT" />
      <PanelBody>
        <p>
          A sign in link is on its way. It is valid for one use and expires shortly, so open it on
          the device you want to work on.
        </p>
        <p className="text-ink-faint mt-3 text-[12px]">
          Nothing arrived? Check the spam folder, then ask for another link. If your address has no
          membership on this portal, no link is sent.
        </p>
      </PanelBody>
    </Panel>
  );
}
