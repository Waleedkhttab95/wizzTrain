import type { ProgramStatus } from '@wizzapp/shared';
import { cn } from '@/components/ui/cn';

/**
 * v0.5 F10 — whether the client can see this programme.
 *
 * Drawn as a chip rather than a word in a sentence because it answers a
 * question the trainer asks at a glance, in the middle of editing: "has he
 * got this yet?"
 */
export function ProgramStatusBadge({
  status,
  className,
}: {
  status: ProgramStatus;
  className?: string;
}) {
  const published = status === 'PUBLISHED';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-bold',
        published ? 'bg-accent text-accent-ink' : 'bg-surface-alt text-text-muted',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-2 rounded-full', published ? 'bg-accent-ink' : 'bg-text-faint')}
      />
      {published ? 'منشور للمتدرب' : 'مسودة — لا يراها المتدرب'}
    </span>
  );
}
