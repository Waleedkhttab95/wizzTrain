'use client';

import type { PendingCheckInView } from '@wizzapp/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { STATUS_LABEL, orderForHome, pendingCheckIns } from '@/lib/clientCheckins';
import { counted, longDate } from '@/lib/format';

/**
 * This week's check-ins on the client's home screen.
 *
 * Renders nothing at all when there are none — an empty card saying "no
 * check-ins" is a worse home screen than no card. An answered one stays, in a
 * quieter state: see `orderForHome`.
 */
export function PendingCheckIns() {
  const [entries, setEntries] = useState<PendingCheckInView[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    pendingCheckIns(controller.signal)
      .then((rows) => setEntries(orderForHome(rows)))
      // A check-in block that fails to load should not take the home screen
      // with it; the trainer's chase is the real backstop either way.
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (entries.length === 0) return null;

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-[15px] font-bold text-text">مراجعة الأسبوع</h2>

      {entries.map((entry) => {
        const sent = entry.submittedAt !== null;
        return (
        <Link
          key={entry.formId}
          href={`/client/checkin/${entry.formId}`}
          className={cn(
            'flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3.5 transition-colors',
            sent
              ? 'border-border bg-surface-alt hover:border-accent-tint-3'
              : entry.status === 'OVERDUE'
                ? 'border-warn bg-warn-ghost'
                : 'border-border bg-card hover:border-accent-tint-3',
          )}
        >
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold text-text">
              {entry.title}
            </span>
            <span className="block pt-0.5 text-[12.5px] text-text-muted">
              {counted(entry.questionCount, {
                one: 'سؤال واحد',
                two: 'سؤالان',
                few: '# أسئلة',
                many: '# سؤالًا',
              })}{' '}
              ·{' '}
              {sent
                ? 'يمكنك تعديلها'
                : `${entry.status === 'OVERDUE' ? 'كانت' : 'موعدها'} ${longDate(entry.dueDate)}`}
            </span>
          </span>
          <span
            className={cn(
              'shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold',
              sent
                ? 'bg-good-ghost-3 text-good-ink-strong'
                : entry.status === 'OVERDUE'
                  ? 'bg-warn text-white'
                  : entry.status === 'DUE'
                    ? 'bg-accent-pressed text-white'
                    : 'bg-surface-alt text-text-muted',
            )}
          >
            {sent ? 'تم الإرسال' : STATUS_LABEL[entry.status]}
          </span>
        </Link>
        );
      })}
    </section>
  );
}
