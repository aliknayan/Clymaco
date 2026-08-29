import { sendSignInLinkAction, signInWithGoogleAction } from '@/features/auth/actions';
import { Button } from '@/components/ui/button';
import { Panel, PanelBar, PanelBody } from '@/components/ui/panel';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Sign in' };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

  return (
    <Panel>
      <PanelBar title="Sign in" meta="PORTAL ACCESS" />
      <PanelBody>
        {error ? (
          <p className="border-red text-red mb-4 border-l-2 pl-3 text-[13px]">
            That sign in link did not work. Ask for a new one below.
          </p>
        ) : null}

        <form action={sendSignInLinkAction} className="space-y-3">
          <label className="label block" htmlFor="email">
            Work email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            spellCheck={false}
            placeholder="you@company.com"
            className="border-rule bg-paper focus:border-house h-10 w-full border px-3 font-mono text-[13px] outline-none"
          />
          <Button type="submit" className="w-full">
            Email me a sign in link
          </Button>
        </form>

        {googleEnabled ? (
          <>
            <div className="border-rule text-ink-faint my-5 border-t pt-3 text-center">
              <span className="label">or</span>
            </div>
            <form action={signInWithGoogleAction}>
              <Button type="submit" variant="outline" className="w-full">
                Continue with Google
              </Button>
            </form>
          </>
        ) : null}

        <p className="text-ink-faint mt-5 text-[12px]">
          There is no password to remember and none is stored. Access is by invitation, so an
          address with no membership will not receive a link.
        </p>
      </PanelBody>
    </Panel>
  );
}
