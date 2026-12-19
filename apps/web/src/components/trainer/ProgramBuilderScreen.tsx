'use client';

import {
  ApiRoutes,
  type ClientProfile,
  type ExerciseVideo,
  type WorkoutProgramView,
} from '@wizzapp/shared';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ErrorNote } from '@/components/ui/Feedback';
import { PillField } from '@/components/ui/PillField';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { ApiError, api } from '@/lib/api';
import { counted, todayIso } from '@/lib/format';
import { firstSetsProblem, setsProblem } from '@/lib/sets';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import {
  emptyDay,
  emptyExercise,
  hasChanges,
  isBlank,
  toDraft,
  type Draft,
  type DraftExercise,
} from './programDraft';
import { ExerciseNameCombobox } from './ExerciseNameCombobox';
import { ExerciseVideoField } from './ExerciseVideoField';
import { SaveAsTemplateDialog } from './SaveAsTemplateDialog';
import { ProgramStatusBadge } from './ProgramStatusBadge';
import { TemplatePicker } from './TemplatePicker';
import { saveProgram } from './programSave';

const ROW =
  'h-11 min-w-0 rounded-full border border-border bg-input-bg text-text ' +
  'transition-colors placeholder:text-placeholder focus:border-accent-pressed focus:outline-none';

export function ProgramBuilderScreen({
  client,
  onSaved,
}: {
  client: ClientProfile;
  onSaved: () => void;
}) {
  /** Server ids of the exercises as loaded, for looking up their videos. */
  const { notify } = useToast();
  const program = client.activeProgram;

  const [draft, setDraft] = useState<Draft>(() => seed(program));
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [templating, setTemplating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  /** Row to focus once React has committed it — set when Enter adds a row. */
  const [focusKey, setFocusKey] = useState<string | null>(null);

  // Re-seed when the loaded program changes underneath us (after a save).
  const loadedId = useRef(program?.id ?? null);
  useEffect(() => {
    if (loadedId.current !== (program?.id ?? null)) {
      loadedId.current = program?.id ?? null;
      setDraft(seed(program));
    }
  }, [program]);

  const dirty = hasChanges(program, draft);

  /**
   * v0.5 F10. The client sees a programme only once it is published, so this
   * button is the handover — and the API refuses an empty programme, which we
   * mirror here so the reason is visible before the click rather than after.
   */
  const published = program?.status === 'PUBLISHED';
  const hasExercise = draft.days.some((day) =>
    day.exercises.some((exercise) => exercise.name.trim() !== ''),
  );
  const blocker = dirty
    ? 'احفظ التغييرات أولًا'
    : !hasExercise
      ? 'أضف يومًا وتمرينًا واحدًا على الأقل'
      : null;

  async function setStatus(next: 'DRAFT' | 'PUBLISHED') {
    if (
      next === 'DRAFT' &&
      !window.confirm('إرجاع البرنامج إلى مسودة؟ سيختفي من تطبيق المتدرب حتى تنشره مرة أخرى.')
    ) {
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      await api.patch(ApiRoutes.programs.status(program!.id), { status: next });
      notify(next === 'PUBLISHED' ? 'نُشر البرنامج — أصبح ظاهرًا للمتدرب' : 'أُعيد البرنامج إلى مسودة');
      onSaved();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'تعذّر تغيير حالة البرنامج');
    } finally {
      setPublishing(false);
    }
  }

  /** A draft nobody has trained on can go without taking any history with it. */
  const discardable =
    program?.status === 'DRAFT' &&
    program.days.every((day) => day.exercises.every((exercise) => exercise.logs.length === 0));

  async function discard() {
    if (!window.confirm('حذف هذه المسودة نهائيًا؟ إن كان للمتدرب برنامج منشور عاد هو الظاهر هنا.')) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.del(ApiRoutes.programs.byId(program!.id));
      notify('تم حذف المسودة');
      onSaved();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'تعذّر حذف المسودة');
      setSaving(false);
    }
  }

  /**
   * Videos changed since the programme was loaded. They save on their own, so
   * the result is kept here: reloading the client to pick one up would remount
   * this screen and throw away every other edit still in the draft.
   */
  const [videos, setVideos] = useState<Record<string, ExerciseVideo | null>>({});

  /** The video the server currently holds for a saved exercise. */
  const videoFor = (exerciseId: string | null) => {
    if (!exerciseId) return null;
    if (exerciseId in videos) return videos[exerciseId];
    return (
      program?.days.flatMap((d) => d.exercises).find((e) => e.id === exerciseId)?.video ?? null
    );
  };

  // With no programme yet the template picker is on screen instead, and the
  // placeholder draft behind it is not the trainer's work.
  useUnsavedGuard(program !== null && dirty);

  const mutateDay = useCallback(
    (dayKey: string, change: (day: Draft['days'][number]) => Draft['days'][number]) => {
      setDraft((current) => ({
        ...current,
        days: current.days.map((day) => (day.key === dayKey ? change(day) : day)),
      }));
    },
    [],
  );

  function setExercise(dayKey: string, key: string, field: keyof DraftExercise, value: string) {
    mutateDay(dayKey, (day) => ({
      ...day,
      exercises: day.exercises.map((exercise) =>
        exercise.key === key ? { ...exercise, [field]: value } : exercise,
      ),
    }));
  }

  /** Returns the new row's key so callers can move focus to it. */
  function addExercise(dayKey: string): string {
    const created = emptyExercise();
    mutateDay(dayKey, (day) => ({ ...day, exercises: [...day.exercises, created] }));
    return created.key;
  }

  // Focus after commit. requestAnimationFrame can fire before React has painted
  // the new row, which left the caret nowhere.
  useEffect(() => {
    if (!focusKey) return;
    document.querySelector<HTMLInputElement>(`[data-row="${focusKey}"] [data-role="exercise-name"]`)?.focus();
    setFocusKey(null);
  }, [focusKey]);

  /** Enter moves to the next row, adding one when you're on the last. */
  function onRowKeyDown(event: KeyboardEvent<HTMLDivElement>, dayKey: string, index: number) {
    if (event.key !== 'Enter') return;
    event.preventDefault();

    const day = draft.days.find((d) => d.key === dayKey);
    if (!day) return;

    if (index === day.exercises.length - 1) {
      setFocusKey(addExercise(dayKey));
      return;
    }

    setFocusKey(day.exercises[index + 1].key);
  }

  function moveDay(from: number, to: number) {
    if (to < 0 || to >= draft.days.length || from === to) return;
    setDraft((current) => {
      const days = [...current.days];
      const [moved] = days.splice(from, 1);
      days.splice(to, 0, moved);
      return { ...current, days };
    });
  }

  /** Exercises the client has recorded work against; the API keeps those. */
  const logged = new Set(
    program?.days.flatMap((d) => d.exercises.filter((e) => e.logs.length > 0).map((e) => e.id)),
  );
  const isLogged = (exercise: DraftExercise) => exercise.id !== null && logged.has(exercise.id);

  function removeDay(day: Draft['days'][number]) {
    if (day.exercises.some(isLogged)) {
      notify('لا يمكن حذف هذا اليوم — المتدرب سجّل تمارين فيه، وستُحذف تسجيلاته معه', 'bad');
      return;
    }
    const worthAsking = day.exercises.some((exercise) => !isBlank(exercise));
    if (worthAsking && !window.confirm(`حذف «${day.name || 'اليوم'}» بكل تمارينه؟`)) return;
    setDraft((c) => ({ ...c, days: c.days.filter((d) => d.key !== day.key) }));
  }

  function removeExercise(dayKey: string, exercise: DraftExercise) {
    if (isLogged(exercise)) {
      notify('لا يمكن حذف هذا التمرين — المتدرب سجّله، وستُحذف تسجيلاته معه', 'bad');
      return;
    }
    if (!isBlank(exercise) && !window.confirm(`حذف تمرين «${exercise.name.trim()}»؟`)) return;
    mutateDay(dayKey, (d) => ({
      ...d,
      exercises: d.exercises.filter((x) => x.key !== exercise.key),
    }));
  }

  async function save() {
    if (!draft.title.trim()) {
      setError('عنوان البرنامج مطلوب');
      return;
    }
    if (!draft.startDate) {
      setError('تاريخ البداية مطلوب');
      return;
    }
    const badSets = firstSetsProblem(draft.days);
    if (badSets) {
      setError(badSets);
      notify(badSets, 'bad');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await saveProgram(client.id, program, draft);
      notify('تم حفظ البرنامج');
      onSaved();
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'تعذّر حفظ البرنامج';
      setError(message);
      notify(message, 'bad');
    } finally {
      setSaving(false);
    }
  }

  // A client with no programme gets the choice first: reuse a saved template,
  // or start empty. The builder proper appears once one exists.
  if (!program) {
    return <TemplatePicker clientId={client.id} onCreated={onSaved} />;
  }

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <ProgramStatusBadge status={program.status} />
          {dirty && (
            <span className="rounded-full bg-accent-tint px-3 py-1.5 text-[12.5px] font-semibold text-accent-tint-ink">
              تغييرات غير محفوظة
            </span>
          )}
          {blocker && (!published || dirty) && (
            <span className="text-[12.5px] text-text-muted">{blocker}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setStatus(published ? 'DRAFT' : 'PUBLISHED')}
            // Changing the status reloads the programme, so it waits for a save in
            // either direction.
            disabled={publishing || saving || dirty || (!published && blocker !== null)}
            className={cn(
              'flex h-[50px] items-center rounded-full px-[22px] font-[family-name:var(--font-display)] text-[16px] font-bold transition-colors',
              'disabled:cursor-not-allowed disabled:opacity-45',
              published
                ? 'border border-border text-text-muted hover:bg-surface-alt'
                : 'bg-accent-pressed text-white hover:bg-brand-ink',
            )}
          >
            {publishing ? 'لحظة…' : published ? 'إرجاع لمسودة' : 'انشر للمتدرب'}
          </button>
          <button
            onClick={save}
            disabled={saving || !dirty}
            className="flex h-[50px] items-center rounded-full bg-accent px-[26px] font-[family-name:var(--font-display)] text-[17px] font-bold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? 'جارٍ الحفظ…' : 'حفظ البرنامج'}
          </button>
        </div>
      </div>

      {error && <ErrorNote message={error} />}

      <div className="grid gap-4 rounded-[16px] bg-surface p-[22px] [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
        <PillField
          label="عنوان البرنامج"
          placeholder="تنشيف 8 أسابيع"
          value={draft.title}
          onChange={(e) => setDraft((c) => ({ ...c, title: e.target.value }))}
        />
        <PillField
          label="تاريخ البداية"
          type="date"
          value={draft.startDate}
          onChange={(e) => setDraft((c) => ({ ...c, startDate: e.target.value }))}
        />
      </div>

      {draft.days.map((day, dayIndex) => {
        const filled = day.exercises.filter((exercise) => !isBlank(exercise)).length;

        return (
          <section
            key={day.key}
            data-day={day.key}
            onDragOver={(event) => {
              if (!dragging || dragging === day.key) return;
              event.preventDefault();
              moveDay(
                draft.days.findIndex((d) => d.key === dragging),
                dayIndex,
              );
            }}
            className={cn(
              'flex flex-col gap-3.5 rounded-[16px] bg-surface p-[22px] border border-line-soft',
              dragging === day.key && 'opacity-50',
            )}
          >
            <div className="flex flex-wrap items-center gap-3">
              <button
                draggable
                onDragStart={() => setDragging(day.key)}
                onDragEnd={() => setDragging(null)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    moveDay(dayIndex, dayIndex - 1);
                  }
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    moveDay(dayIndex, dayIndex + 1);
                  }
                }}
                aria-label={`ترتيب ${day.name} — استخدم الأسهم للتحريك`}
                className="hidden size-11 cursor-grab place-items-center rounded-full text-[18px] tracking-[2px] text-text-faint transition-colors hover:bg-surface-alt active:cursor-grabbing md:grid"
              >
                ⋮⋮
              </button>
              {/* Dragging needs a mouse, so a phone gets arrows instead. */}
              <div className="flex gap-1 md:hidden">
                {(['up', 'down'] as const).map((direction) => {
                  const to = dayIndex + (direction === 'up' ? -1 : 1);
                  return (
                    <button
                      key={direction}
                      onClick={() => moveDay(dayIndex, to)}
                      disabled={to < 0 || to >= draft.days.length}
                      aria-label={`${direction === 'up' ? 'تقديم' : 'تأخير'} ${day.name || 'اليوم'}`}
                      className="grid size-11 place-items-center rounded-full bg-surface-alt text-[17px] transition-colors disabled:opacity-40"
                    >
                      {direction === 'up' ? '↑' : '↓'}
                    </button>
                  );
                })}
              </div>

              <input
                value={day.name}
                onChange={(e) => mutateDay(day.key, (d) => ({ ...d, name: e.target.value }))}
                aria-label="اسم اليوم"
                placeholder={`يوم ${dayIndex + 1}`}
                className={cn(
                  ROW,
                  'h-[46px] min-w-[180px] flex-1 px-[18px]',
                  'font-[family-name:var(--font-display)] text-[19px] font-bold',
                )}
              />

              <span className="text-[13px] font-semibold text-text-muted">
                {counted(filled, {
                  one: 'تمرين واحد',
                  two: 'تمرينان',
                  few: '# تمارين',
                  many: '# تمرينًا',
                })}
              </span>

              <button
                onClick={() => removeDay(day)}
                className="h-11 rounded-full border border-bad/40 px-4 text-[13.5px] font-semibold text-bad transition-colors hover:bg-bad-ghost"
              >
                حذف اليوم
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {day.exercises.map((exercise, index) => {
                const badSets = exercise.name.trim() ? setsProblem(exercise.sets) : null;
                return (
                  <div
                    key={exercise.key}
                    data-row={exercise.key}
                    onKeyDown={(event) => onRowKeyDown(event, day.key, index)}
                    className="flex flex-wrap items-center gap-2.5 rounded-[12px] bg-bg p-3"
                  >
                    <ExerciseNameCombobox
                      value={exercise.name}
                      onChange={(next) => setExercise(day.key, exercise.key, 'name', next)}
                      // No id is threaded through the draft: the API files an
                      // exercise under its normalised name anyway, so picking
                      // from the list and typing the same name link to the very
                      // same entry.
                      onPick={(item) => setExercise(day.key, exercise.key, 'name', item.name)}
                      placeholder="اسم التمرين"
                      inputProps={{ 'data-role': 'exercise-name' }}
                      wrapperClassName="[flex:3_1_160px]"
                      className={cn(ROW, 'w-full px-4 text-[14.5px] font-semibold')}
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={exercise.sets}
                      onChange={(e) => setExercise(day.key, exercise.key, 'sets', e.target.value)}
                      placeholder="سِت"
                      aria-label="عدد المجموعات"
                      aria-invalid={badSets !== null}
                      className={cn(
                        ROW,
                        'tnum px-2.5 text-center text-[15px] [flex:1_1_64px]',
                        badSets && 'border-bad',
                      )}
                    />
                    <input
                      value={exercise.reps}
                      onChange={(e) => setExercise(day.key, exercise.key, 'reps', e.target.value)}
                      placeholder="تكرارات"
                      aria-label="التكرارات"
                      className={cn(ROW, 'px-2.5 text-center text-[15px] [flex:1_1_76px]')}
                    />
                    <input
                      value={exercise.rest}
                      onChange={(e) => setExercise(day.key, exercise.key, 'rest', e.target.value)}
                      placeholder="راحة"
                      aria-label="فترة الراحة"
                      className={cn(ROW, 'px-2.5 text-center text-[14px] [flex:1_1_72px]')}
                    />
                    <input
                      value={exercise.notes}
                      onChange={(e) => setExercise(day.key, exercise.key, 'notes', e.target.value)}
                      placeholder="ملاحظة للمتدرب"
                      aria-label="ملاحظة للمتدرب"
                      className={cn(ROW, 'px-4 text-[14px] [flex:3_1_150px]')}
                    />
                    <button
                      onClick={() => removeExercise(day.key, exercise)}
                      title="حذف التمرين"
                      aria-label={`حذف ${exercise.name || 'التمرين'}`}
                      className="grid size-11 flex-none place-items-center rounded-full bg-surface-alt text-[18px] text-accent-pressed transition-colors hover:bg-bad-ghost hover:text-bad"
                    >
                      ×
                    </button>

                    {/* Video saves straight away rather than joining the draft —
                        a file can't survive in local state across a navigation. */}
                    <div className="w-full">
                      <ExerciseVideoField
                        exerciseId={exercise.id}
                        video={videoFor(exercise.id)}
                        onChanged={(video) => {
                          const { id } = exercise;
                          if (id) setVideos((current) => ({ ...current, [id]: video }));
                        }}
                      />
                    </div>
                    {badSets && <p className="w-full text-[12.5px] text-bad">{badSets}</p>}
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => addExercise(day.key)}
              className="h-11 self-start rounded-full border border-dashed border-border-dashed px-5 text-[14.5px] font-semibold text-text-muted transition-colors hover:bg-accent-tint hover:text-accent-pressed"
            >
              + تمرين جديد (Enter ينقلك للسطر التالي)
            </button>
          </section>
        );
      })}

      <button
        onClick={() => setDraft((c) => ({ ...c, days: [...c.days, emptyDay(c.days.length)] }))}
        className="h-14 rounded-[16px] border border-dashed border-border-dashed font-[family-name:var(--font-display)] text-[18px] font-bold text-text-muted transition-colors hover:bg-accent-tint hover:text-accent-pressed"
      >
        + إضافة يوم تمرين
      </button>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-5">
        <button
          onClick={() => setTemplating(true)}
          disabled={dirty || saving || !hasExercise}
          className="h-11 rounded-full border border-border px-5 text-[14px] font-semibold transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-45"
        >
          احفظه كجدول جاهز
        </button>
        {discardable && (
          <button
            onClick={discard}
            disabled={saving || publishing}
            className="h-11 rounded-full border border-bad/40 px-5 text-[14px] font-semibold text-bad transition-colors hover:bg-bad-ghost disabled:opacity-45"
          >
            حذف المسودة
          </button>
        )}
        {(dirty || !hasExercise) && (
          <span className="text-[12.5px] text-text-muted">
            {dirty ? 'احفظ التغييرات قبل حفظه كجدول جاهز' : 'أضف تمرينًا قبل حفظه كجدول جاهز'}
          </span>
        )}
      </div>

      {templating && (
        <SaveAsTemplateDialog program={program} onClose={() => setTemplating(false)} />
      )}
    </div>
  );
}

/** A brand-new program starts with today's date and one empty day to fill. */
function seed(program: WorkoutProgramView | null): Draft {
  const draft = toDraft(program);
  if (program) return draft;
  return { title: '', startDate: todayIso(), days: [emptyDay(0)] };
}
