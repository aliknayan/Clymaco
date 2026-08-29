import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[60ch] px-6 py-24">
      <p className="label">Error 404</p>
      <h1 className="mt-2 font-sans text-[24px]">No such page.</h1>
      <p className="text-ink-muted mt-2">
        The reference you followed does not exist in this workspace.
      </p>
      <Link href="/" className="text-house mt-4 inline-block font-sans text-[13px]">
        Return to the dashboard
      </Link>
    </div>
  );
}
