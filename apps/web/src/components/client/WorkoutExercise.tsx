'use client';

import { ApiRoutes, type ExerciseItemView, type ExerciseLogView } from '@wizzapp/shared';
import { useState } from 'react';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { todayIso } from '@/lib/format';
import { localDateOf } from '@/lib/workoutDay';
import { parseWeight } from '@/lib/workoutEntry';

const INPUT =
  'h-[52px] min-w-0 rounded-full border border-border bg-input-bg px-4 text-[19px] font-bold ' +
  'text-center transition-colors placeholder:text-placeholder focus:border-accent-pressed focus:outline-none';

const ACTION =
  'h-[50px] rounded-full font-[family-name:var(--font-display)] text-[17px] font-bold ' +
  'transition-colors disabled:opacity-60';

/**
 * One exercise as the client works through it. Logging is two fields and a
 * button on the card itself — they're standing at a rack with one hand free.
 */
export function WorkoutExercise({
  index,
  exercise,
  primary,
  onLogged,
}: {
  index: number;
  exercise: ExerciseItemView;
  /** The next one to do. Only it wears the lime; the rest wait in navy. */
  primary: boolean;
  onLogged: (updated: ExerciseItemView) => void;
}) {
  const { notify } = useToast();
  const today = todayIso();
  const todayLogs = exercise.logs.filter((log) => localDateOf(log.completedAt) === today);
  const done = todayLogs.length > 0;

  const [weight, setWeight] = useState(() => String(todayLogs[0]?.actualWeightKg ?? ''));
  const [actual, setActual] = useState(() => todayLogs[0]?.actualReps ?? '');
  const [weightProblem, setWeightProblem] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const locked = done && !editing;

  async function run(work: () => Promise<void>) {
    setSaving(true);
    try {
      await work();
      setEditing(false);
    } catch (caught) {
      notify(
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الحفظ',
        'bad',
      );
    } finally {
      setSaving(false);
    }
  }

  function save() {
    const entry = parseWeight(weight);
    setWeightProblem(entry.ok ? null : entry.problem);
    if (!entry.ok) return;

    const reps = actual.trim();
    const [current] = todayLogs;

    void run(async () => {
      if (current) {
        const updated = await api.patch<ExerciseLogView>(ApiRoutes.exercises.log(current.id), {
          actualWeightKg: entry.kg,
          actualReps: reps || null,
        });
        onLogged({
          ...exercise,
          logs: exercise.logs.map((log) => (log.id === updated.id ? updated : log)),
        });
        notify('تم حفظ التعديل');
      } else {
        const created = await api.post<ExerciseLogView>(ApiRoutes.exercises.logs(exercise.id), {
          actualWeightKg: entry.kg ?? undefined,
          actualReps: reps || undefined,
        });
        onLogged({ ...exercise, logs: [created, ...exercise.logs] });
        notify('تم تسجيل التمرين');
      }
      setWeight(String(entry.kg ?? ''));
    });
  }

  /** Back to what is recorded, as if "تعديل" was never pressed. */
  function cancel() {
    setWeight(String(todayLogs[0]?.actualWeightKg ?? ''));
    setActual(todayLogs[0]?.actualReps ?? '');
    setWeightProblem(null);
    setEditing(false);
  }

  function remove() {
    if (!window.confirm(`حذف تسجيل «${exercise.name}» لليوم؟`)) return;
    void run(async () => {
      for (const log of todayLogs) {
        await api.del(ApiRoutes.exercises.log(log.id));
      }
      onLogged({
        ...exercise,
        logs: exercise.logs.filter((log) => !todayLogs.some((t) => t.id === log.id)),
      });
      setWeight('');
      setActual('');
      setWeightProblem(null);
      notify('تم حذف التسجيل');
    });
  }

  return (
    <section
      className={cn(
        'flex flex-col gap-3 rounded-[16px] p-4.5 border border-line-soft',
        done ? 'bg-good-ghost' : 'bg-surface',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid size-9 flex-none place-items-center rounded-full text-[15px] font-bold',
            done ? 'bg-good text-white' : 'bg-accent-tint text-accent-pressed',
          )}
        >
          <Num>{index}</Num>
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="font-[family-name:var(--font-display)] text-[21px] leading-[1.25] font-bold">
            {exercise.name}
          </h2>
          {/* Reps and the rest interval are free text the trainer types, and
              they routinely contain Arabic ("60 ثانية"). Forcing the whole
              line into an LTR isolate would flip those words to the wrong
              side, so only tabular numerals are applied here. */}
          <p className="tnum text-[14px] font-semibold text-text-muted">
            {exercise.sets} × {exercise.reps}
            {exercise.restInterval ? ` · راحة ${exercise.restInterval}` : ''}
          </p>
        </div>

        <span
          className={cn(
            'grid size-[26px] flex-none place-items-center rounded-full text-[14px] font-bold',
            done ? 'bg-accent text-accent-ink' : 'bg-surface-alt text-text-faint',
          )}
          aria-hidden="true"
        >
          {done ? '✓' : '−'}
        </span>
      </div>

      {/* An uploaded clip plays inline; a link opens where it lives, because a
          YouTube or Instagram URL can't be dropped into a <video> element. */}
      {exercise.video &&
        (exercise.video.kind === 'upload' ? (
          <video
            src={exercise.video.url}
            controls
            playsInline
            preload="metadata"
            className="w-full rounded-[12px] bg-black"
            aria-label={`فيديو شرح ${exercise.name}`}
          />
        ) : (
          <a
            href={exercise.video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-[12px] bg-accent-tint px-4 py-3 text-[14px] font-bold text-accent-tint-ink transition-colors hover:bg-accent-tint-2"
          >
            <PlayIcon />
            شاهد شرح التمرين
          </a>
        ))}

      {exercise.notes && (
        <p className="rounded-[12px] bg-accent-tint px-3.5 py-3 text-[13.5px] leading-relaxed text-accent-tint-ink">
          {exercise.notes}
        </p>
      )}

      <div className="flex flex-wrap gap-2.5">
        <label className="flex min-w-0 flex-col gap-1.5 text-[12.5px] font-semibold text-text-muted [flex:1_1_130px]">
          الوزن المستخدم (كجم)
          <input
            inputMode="decimal"
            value={weight}
            onChange={(e) => {
              setWeight(e.target.value);
              setWeightProblem(null);
            }}
            aria-invalid={weightProblem !== null}
            placeholder="60"
            disabled={locked}
            className={cn(INPUT, 'tnum disabled:opacity-60', weightProblem && 'border-bad')}
          />
          {weightProblem && (
            <span role="alert" className="text-bad">
              {weightProblem}
            </span>
          )}
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-[12.5px] font-semibold text-text-muted [flex:1_1_130px]">
          التكرارات الفعلية
          <input
            dir="ltr"
            value={actual}
            onChange={(e) => setActual(e.target.value)}
            placeholder="10/9/9"
            disabled={locked}
            className={cn(INPUT, 'disabled:opacity-60')}
          />
        </label>
      </div>

      {locked ? (
        <button onClick={() => setEditing(true)} className={cn(ACTION, 'bg-good-ghost-2 text-good-ink')}>
          تم التسجيل — تعديل
        </button>
      ) : (
        <button
          onClick={save}
          disabled={saving}
          className={cn(
            ACTION,
            primary
              ? 'bg-accent text-accent-ink hover:bg-accent-hover'
              : 'bg-accent-pressed text-white hover:bg-brand-ink',
          )}
        >
          {saving ? '…' : editing ? 'حفظ التعديل' : 'سجّل التمرين'}
        </button>
      )}

      {editing && (
        <div className="flex flex-wrap justify-between gap-2">
          <button
            onClick={cancel}
            disabled={saving}
            className="min-h-11 rounded-full border border-border bg-surface px-5 text-[14px] font-semibold transition-colors hover:bg-surface-alt disabled:opacity-60"
          >
            إلغاء
          </button>
          <button
            onClick={remove}
            disabled={saving}
            className="min-h-11 rounded-full border border-bad/40 px-5 text-[14px] font-semibold text-bad transition-colors hover:bg-bad-ghost disabled:opacity-60"
          >
            حذف التسجيل
          </button>
        </div>
      )}
    </section>
  );
}

function PlayIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5 16 12l-6 3.5z" />
    </svg>
  );
}
