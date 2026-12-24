import type { ProgramStatus } from '@wizzapp/shared';
import { cn } from '@/components/ui/cn';

/**
 * v0.5 F10 — whether the client can see this programme.
 *
 * Drawn as a chip rather than a word in a sentence because it answers a
 * question the trainer asks at a glance, in the middle of editing: "has he
 * got this yet?" It is a state, so it wears the state colours and leaves the
 * accent to the screen's main button.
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
        published ? 'bg-good-ghost text-good-ink' : 'bg-warn-ghost text-warn',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-2 rounded-full', published ? 'bg-good' : 'bg-warn')}
      />
      {published ? 'منشور للمتدرب' : 'مسودة — لا يراها المتدرب'}
    </span>
  );
}
