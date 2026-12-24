'use client';

import { ApiRoutes, type ExerciseItemView, type ExerciseLogView } from '@wizzapp/shared';
import { useMemo, useState } from 'react';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { decimal, relativeDay, todayIso } from '@/lib/format';
import { localDateOf } from '@/lib/workoutDay';
import {
  parseRows,
  previousSession,
  rowsFor,
  type ParsedSets,
  type SetRow,
} from '@/lib/workoutSets';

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
  /** The next one to do. Only it wears the accent; the rest wait in tint. */
  primary: boolean;
  onLogged: (updated: ExerciseItemView) => void;
}) {
  const { notify } = useToast();
  const today = todayIso();
  const isToday = (log: ExerciseLogView) => localDateOf(log.completedAt) === today;
  const todayLogs = exercise.logs.filter(isToday);
  const done = todayLogs.length > 0;

  /**
   * What they lifted last time, which is the number they are actually trying
   * to beat. Recomputed from `exercise.logs` rather than fetched: the active
   * programme already arrives with recent sets attached, so this costs a pass
   * over an array the card is holding anyway.
   */
  const previous = useMemo(
    () => previousSession(exercise.logs, today),
    [exercise.logs, today],
  );

  /** Last time's set 2 belongs beside this time's set 2, so index it by number. */
  const previousBySet = useMemo(
    () => new Map((previous?.sets ?? []).map((set) => [set.setNumber, set])),
    [previous],
  );

  const [rows, setRows] = useState<SetRow[]>(() => rowsFor(exercise.sets, todayLogs));
  const [problem, setProblem] = useState<ParsedSets & { ok: false } | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const locked = done && !editing;

  /**
   * Every cell stands alone. Nothing a client types in one set changes
   * another: the grid records what happened, and guessing that the next set
   * used the same weight would be the app putting a number in a row the
   * client never touched.
   */
  function edit(index: number, field: 'weight' | 'reps', value: string) {
    setProblem(null);
    setRows((current) =>
      current.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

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
    const parsed = parseRows(rows);
    if (!parsed.ok) {
      setProblem(parsed);
      return;
    }
    setProblem(null);

    void run(async () => {
      const logs = await api.put<ExerciseLogView[]>(ApiRoutes.exercises.sets(exercise.id), {
        sets: parsed.sets,
      });

      // Today's sets are replaced wholesale; earlier days are untouched.
      onLogged({
        ...exercise,
        logs: [...logs, ...exercise.logs.filter((log) => !isToday(log))],
      });
      setRows(rowsFor(exercise.sets, logs));
      notify(logs.length === 0 ? 'تم مسح تسجيل اليوم' : 'تم حفظ الجولات');
    });
  }

  /** Back to what is recorded, as if "تعديل" was never pressed. */
  function cancel() {
    setRows(rowsFor(exercise.sets, todayLogs));
    setProblem(null);
    setEditing(false);
  }

  function remove() {
    if (!window.confirm(`حذف تسجيل «${exercise.name}» لليوم؟`)) return;
    void run(async () => {
      // An empty list is how the day is cleared — one request, not one per set.
      await api.put<ExerciseLogView[]>(ApiRoutes.exercises.sets(exercise.id), { sets: [] });
      onLogged({ ...exercise, logs: exercise.logs.filter((log) => !isToday(log)) });
      setRows(rowsFor(exercise.sets, []));
      setProblem(null);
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
            done ? 'bg-good text-accent-ink' : 'bg-accent-tint text-accent-pressed',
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

      {/* One row per planned set. The whole grid saves at once, so a client
          correcting set 2 and clearing set 3 does it in a single press. */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 px-1 text-[12.5px] font-semibold text-text-muted">
          <span className="w-9 flex-none text-center">الجولة</span>
          {previous && <span className="w-14 flex-none text-center">السابق</span>}
          <span className="flex-1">الوزن (كجم)</span>
          <span className="flex-1">التكرارات</span>
        </div>

        {rows.map((row, index) => {
          const bad = problem?.setNumber === row.setNumber ? problem : null;
          return (
            <div key={row.setNumber} className="flex items-center gap-2">
              <span className="flex w-9 flex-none justify-center" aria-hidden="true">
                <span className="grid size-7 place-items-center rounded-full bg-surface-alt text-[12.5px] font-bold text-text-muted">
                  <Num>{row.setNumber}</Num>
                </span>
              </span>

              {previous && (
                <PreviousCell
                  log={previousBySet.get(row.setNumber)}
                  setNumber={row.setNumber}
                  date={previous.date}
                />
              )}

              <input
                inputMode="decimal"
                value={row.weight}
                onChange={(event) => edit(index, 'weight', event.target.value)}
                aria-label={`الوزن بالكيلوجرام للجولة ${row.setNumber}`}
                aria-invalid={bad?.field === 'weight'}
                placeholder="60"
                disabled={locked}
                className={cn(INPUT, 'tnum flex-1 disabled:opacity-60', bad?.field === 'weight' && 'border-bad')}
              />

              <input
                inputMode="numeric"
                value={row.reps}
                onChange={(event) => edit(index, 'reps', event.target.value)}
                aria-label={`التكرارات للجولة ${row.setNumber}`}
                aria-invalid={bad?.field === 'reps'}
                placeholder="10"
                disabled={locked}
                className={cn(INPUT, 'tnum flex-1 disabled:opacity-60', bad?.field === 'reps' && 'border-bad')}
              />
            </div>
          );
        })}

        {problem && (
          <p role="alert" className="px-1 text-[12.5px] font-semibold text-bad">
            الجولة <Num>{problem.setNumber}</Num>: {problem.problem}
          </p>
        )}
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
              : 'bg-accent text-accent-ink hover:bg-accent-hover',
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

/**
 * What this set was last time, in its own column beside the fields.
 *
 * Read-only, outside the inputs: a faint "100" sitting *inside* an empty
 * weight field is indistinguishable at a glance from a 100 that was typed,
 * and an untouched set saves as "done, no numbers" — so that confusion would
 * cost real data. In its own column it can be read and not mistaken for an
 * entry.
 *
 * `—` rather than a blank for a set with no number behind it: an empty cell
 * reads as a rendering gap, a dash reads as "nothing was recorded here".
 */
function PreviousCell({
  log,
  setNumber,
  date,
}: {
  log: ExerciseLogView | undefined;
  setNumber: number;
  date: string;
}) {
  const weight = log && log.actualWeightKg !== null ? decimal(log.actualWeightKg) : null;
  const reps = log && log.actualReps !== null ? String(log.actualReps) : null;

  // `100×10` on its own tells a screen reader nothing about which set it
  // belongs to or when it happened; the column heading is too far away to
  // carry that. The date lives here rather than on screen, where it cost the
  // exercise's own line a second row.
  const label =
    weight === null && reps === null
      ? `لا تسجيل للجولة ${setNumber} في ${relativeDay(date)}`
      : `الجولة ${setNumber} في ${relativeDay(date)}: ${weight ?? '—'} كجم × ${reps ?? '—'}`;

  return (
    <span
      className="w-14 flex-none text-center text-[12.5px] font-semibold text-text-faint"
      title={label}
      aria-label={label}
    >
      {weight === null && reps === null ? (
        '—'
      ) : (
        // One isolate around the whole run. Split across two, the neutral `×`
        // between two digit runs takes the paragraph's RTL direction and the
        // pair renders reversed.
        <Num>{`${weight ?? '—'}×${reps ?? '—'}`}</Num>
      )}
    </span>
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
