import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * A panel is the portal's box: a ruled rectangle with an optional titled bar.
 * No shadow, no radius, no gradient.
 */
export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <section className={cn('border-rule bg-paper-raised border', className)} {...props} />;
}

export function PanelBar({
  title,
  meta,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { title: string; meta?: React.ReactNode }) {
  return (
    <div
      className={cn(
        'border-rule flex items-baseline justify-between gap-4 border-b px-4 py-2.5',
        className,
      )}
      {...props}
    >
      <h2 className="font-sans text-[13px] font-semibold tracking-[0.02em]">{title}</h2>
      {meta ? <span className="mono text-ink-faint">{meta}</span> : null}
    </div>
  );
}

export function PanelBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-4 py-3.5', className)} {...props} />;
}
