export function PageHeader({
  eyebrow,
  title,
  reference,
  children,
}: {
  eyebrow: string;
  title: string;
  reference?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-rule mb-6 border-b pb-4">
      <div className="flex items-baseline justify-between gap-4">
        <p className="label">{eyebrow}</p>
        {reference ? <span className="mono text-ink-faint">{reference}</span> : null}
      </div>
      <h1 className="mt-1.5 font-sans text-[24px]">{title}</h1>
      {children ? <div className="text-ink-muted mt-2 max-w-[70ch]">{children}</div> : null}
    </div>
  );
}
