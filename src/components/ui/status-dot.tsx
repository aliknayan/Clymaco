import { cn } from '@/lib/utils';

export type StatusTone = 'ok' | 'warn' | 'alert' | 'idle';

const tone: Record<StatusTone, string> = {
  ok: 'bg-house',
  warn: 'bg-amber',
  alert: 'bg-red',
  idle: 'bg-ink-faint',
};

export function StatusDot({ status, className }: { status: StatusTone; className?: string }) {
  return (
    <span aria-hidden className={cn('inline-block size-2 shrink-0', tone[status], className)} />
  );
}
