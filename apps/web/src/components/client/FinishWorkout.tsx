'use client';

import { ApiRoutes, type FinishedWorkoutView } from '@wizzapp/shared';
import { useState } from 'react';
import { Num } from '@/components/ui/Num';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';

const ACTION =
  'h-[54px] w-full rounded-full font-[family-name:var(--font-display)] text-[17px] font-bold ' +
  'transition-colors disabled:opacity-60';

/**
 * Ending the day's session.
 *
 * The screen used to simply run out: log the last exercise and the page went
 * quiet, with nothing to press and nothing said. Worse, a client who did four
 * of six had no way to say so — and to the trainer that looked identical to a
 * session still in progress, because one logged exercise was the whole signal.
 *
 * So this is a real action rather than a state the app infers: only the person
 * who trained knows whether they are done.
 */
export function FinishWorkout({
  dayId,
  logged,
  planned,
  finished,
  onChange,
}: {
  dayId: string;
  /** Exercises logged today, for the partial-session warning. */
  logged: number;
  planned: number;
  /** Today's finished session, or null while it is still open. */
  finished: FinishedWorkoutView | null;
  onChange: (finished: FinishedWorkoutView | null) => void;
}) {
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);

  async function finish() {
    // Phrased without a plural to agree with: the counts are digits either
    // side of «من», so the sentence reads the same at one as at eleven.
    if (
      logged < planned &&
      !window.confirm(`سجّلت ${logged} من ${planned}. أتريد إنهاء تمرين اليوم وترك الباقي؟`)
    ) {
      return;
    }

    setSaving(true);
    try {
      onChange(await api.post<FinishedWorkoutView>(ApiRoutes.programs.finishToday, { dayId }));
      notify('أنهيت تمرين اليوم 💪');
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر إنهاء التمرين', 'bad');
    } finally {
      setSaving(false);
    }
  }

  async function reopen() {
    setSaving(true);
    try {
      await api.del(ApiRoutes.programs.finishToday);
      onChange(null);
      notify('أُعيد فتح التمرين');
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'تعذّر فتح التمرين', 'bad');
    } finally {
      setSaving(false);
    }
  }

  if (finished) {
    const skipped = finished.planned - finished.logged;
    return (
      <div className="rounded-[14px] bg-good-ghost p-4 text-center">
        <p className="font-[family-name:var(--font-display)] text-[20px] font-bold text-good-ink-strong">
          أنهيت تمرين اليوم 💪
        </p>
        <p className="mt-1 text-[13.5px] font-semibold text-good-ink">
          {/* The count is the honest version of what they did, not a cheer. */}
          سجّلت <Num>{finished.logged}</Num> من <Num>{finished.planned}</Num>
          {skipped > 0 ? ' — والباقي غدًا' : ' — كامل'}
        </p>
        <button
          onClick={reopen}
          disabled={saving}
          className="mt-2.5 min-h-11 text-[13.5px] font-semibold text-good-ink underline underline-offset-4 disabled:opacity-60"
        >
          أعِد فتحه
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={finish}
      disabled={saving}
      className={cn(
        ACTION,
        logged === 0
          ? 'bg-surface-alt text-text-muted hover:text-text'
          : 'bg-accent text-accent-ink hover:bg-accent-hover',
      )}
    >
      {saving ? 'لحظة…' : 'أنهِ تمرين اليوم'}
    </button>
  );
}
