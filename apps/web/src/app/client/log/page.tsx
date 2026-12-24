'use client';

import { ApiRoutes } from '@wizzapp/shared';
import type {
  CheckInAnswerInput,
  ClientCheckInView,
  ClientSelfView,
  DailyLogView,
  NutritionPlanView,
  PendingCheckInView,
} from '@wizzapp/shared';
import { QuestionInput } from '@/components/client/QuestionInput';
import { dailyFormInLog } from '@/lib/clientCheckins';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorNote, Loading } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { isFinished, markFinished } from '@/lib/finishedLogs';
import { addDaysIso, counted, longDate, todayIso } from '@/lib/format';
import {
  fieldsFor,
  NOTE_CHIPS,
  buildPayload,
  formatValue,
  hintFor,
  isEmptyPayload,
  nudge,
  parseEntry,
  previousValue,
  rangeProblem,
  resumeStep,
  seedValues,
  type FieldKey,
  type Values,
} from '@/lib/logWizard';
import { createSaveQueue, type SaveState } from '@/lib/saveQueue';
import { computeStreak, logFor, previousLog, streakDots } from '@/lib/streak';
import { useApi } from '@/lib/useApi';
import { useUnsavedGuard } from '@/lib/useUnsavedGuard';
import { palette } from '@/lib/palette';

type Phase = 'steps' | 'done';

export default function LogWizardPage() {
  const { notify } = useToast();
  const today = todayIso();
  const yesterday = addDaysIso(today, -1);

  const [date, setDate] = useState(today);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState<Phase>('steps');
  const [values, setValues] = useState<Values>({});
  /** What is being typed right now; null once it has settled into `values`. */
  const [raw, setRaw] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [skipped, setSkipped] = useState<Set<FieldKey>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(Date.now());
  const [seconds, setSeconds] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  /** Opened partway through the day rather than at the first question. */
  const [resumed, setResumed] = useState(false);

  // Two weeks covers the streak and gives the wizard a value to carry over.
  const logs = useApi<DailyLogView[]>(
    (signal) =>
      api.get<DailyLogView[]>('/daily-logs/me', { from: addDaysIso(today, -13), to: today }, signal),
    [today],
  );

  const plan = useApi<NutritionPlanView | null>(
    (signal) =>
      api.get<NutritionPlanView>('/nutrition-plan/active', undefined, signal).catch(() => null),
    [],
  );

  /**
   * Which of the built-in questions this trainee's own coach asks them.
   *
   * The ten are a catalogue, not a script: a trainee cutting weight is asked
   * for the scale every morning and a trainee rehabbing a shoulder is not,
   * and a log that asks everybody for all ten is a log that stops being
   * filled in. A failed read falls back to all ten rather than to none — see
   * `fieldsFor`.
   */
  const me = useApi<ClientSelfView | null>(
    (signal) => api.get<ClientSelfView>('/me', undefined, signal).catch(() => null),
    [],
  );

  const fields = useMemo(() => fieldsFor(me.data?.dailyFields), [me.data]);

  /**
   * The trainer's own daily questions, asked after the built-in fields.
   *
   * The ten built-ins are a fixed catalogue — each writes to its own column,
   * which is what lets them be charted — so anything a trainer wants beyond
   * them is a question on a **daily check-in form**. Those questions belong
   * in this flow rather than on a card of their own: a trainee who has to
   * remember to open a second screen every evening does not, and then the
   * trainer has half a picture.
   *
   * Only one is merged. A trainee with two daily check-ins is a trainer
   * mistake rather than a case to design for, and quietly concatenating them
   * would produce a twenty-step log nobody finishes.
   */
  const pending = useApi<PendingCheckInView[]>(
    (signal) =>
      api.get<PendingCheckInView[]>(ApiRoutes.checkIns.pending, undefined, signal).catch(() => []),
    [],
  );

  const dailyFormId = dailyFormInLog(pending.data ?? []);

  const daily = useApi<ClientCheckInView | null>(
    (signal) =>
      dailyFormId
        ? api
            .get<ClientCheckInView>(ApiRoutes.checkIns.byForm(dailyFormId), undefined, signal)
            .catch(() => null)
        : Promise.resolve(null),
    [dailyFormId],
  );

  /**
   * The questions only appear on **today**.
   *
   * A check-in is always filed against the server's own day, so answering one
   * while back-filling yesterday's numbers would file today's check-in with
   * yesterday's answers. Showing them only on today is the honest version of
   * that constraint.
   */
  const questions = date === today ? (daily.data?.questions ?? []) : [];
  const [answers, setAnswers] = useState<Record<string, CheckInAnswerInput>>({});

  const existing = useMemo(() => logFor(logs.data ?? [], date), [logs.data, date]);
  const previous = useMemo(() => previousLog(logs.data ?? [], date), [logs.data, date]);

  /**
   * The day as it stood when it was opened. Skipping a field falls back to
   * this, so a figure entered by mistake a moment ago can still be taken out.
   */
  const opened = useRef<DailyLogView | null>(null);
  /** The last body the server was asked to keep, to avoid repeating it. */
  const lastBody = useRef<string | null>(null);

  // Every step is saved as it is passed, so leaving halfway loses nothing.
  const { data: rows, set: setRows } = logs;
  const latestRows = useRef<DailyLogView[]>([]);
  latestRows.current = rows ?? [];
  const [queue] = useState(() =>
    createSaveQueue<Record<string, unknown>>(async (body) => {
      const row = await api.post<DailyLogView>('/daily-logs', body);
      latestRows.current = [
        ...latestRows.current.filter((log) => log.logDate !== row.logDate),
        row,
      ];
      setRows(latestRows.current);
    }, setSaveState),
  );
  useUnsavedGuard(saveState === 'failed');

  // Seed once the history arrives, and again whenever the client switches day.
  const seededFor = useRef<string | null>(null);
  const resume = useRef(true);
  useEffect(() => {
    if (!logs.data) return;
    if (seededFor.current === date) return;
    seededFor.current = date;
    const seeded = seedValues(existing, fields);
    opened.current = existing;
    lastBody.current = existing
      ? JSON.stringify(buildPayload(date, seeded, existing.notes ?? '', new Set(), existing))
      : null;
    const finished = existing !== null && isFinished(existing.id);
    const start = resume.current && !finished ? resumeStep(seeded, fields) : 0;
    resume.current = true;
    setStep(start);
    setResumed(start > 0);
    setSaveState('idle');
    setValues(seeded);
    setRaw(null);
    setNote(existing?.notes ?? '');
    setSkipped(new Set());
    startedAt.current = Date.now();
  }, [logs.data, date, existing, fields]);

  /**
   * The day as one list of steps: the built-in fields the trainer chose for
   * this trainee, then the trainer's own daily questions.
   *
   * One list rather than two screens because to the trainee it is one task.
   * The two halves are stored differently — a field is a column on the daily
   * log, a question is a check-in answer — and that difference is the
   * wizard's to hide, not theirs to learn.
   */
  const steps = useMemo(
    () => [
      ...fields.map((field) => ({ kind: 'field' as const, spec: field })),
      ...questions.map((question) => ({ kind: 'question' as const, question })),
    ],
    [fields, questions],
  );

  // `step` can outlive a change to the list — the trainer switches a field
  // off, or the questions arrive, while the wizard is open — so it is clamped
  // rather than indexed blindly. An empty list cannot happen: `fieldsFor`
  // falls back to all ten.
  const total = steps.length;
  const current = steps[Math.min(step, total - 1)];
  const spec = current.kind === 'field' ? current.spec : fields[fields.length - 1];
  const isNote = current.kind === 'field' && current.spec.key === 'note';
  const isQuestion = current.kind === 'question';

  const value = values[spec.key];
  const last = previousValue(spec, previous);

  function goTo(next: number) {
    setRaw(null);
    setError(null);
    setResumed(false);
    setStep(next);
  }

  function back() {
    if (step === 0) return;
    // Leaving an unusable figure behind would fail every save after it.
    if (!isQuestion && value !== undefined && rangeProblem(spec, value)) {
      setValues((previousValues) => ({ ...previousValues, [spec.key]: undefined }));
    }
    goTo(step - 1);
  }

  /** Switching day swaps every value, so anything still on its way goes first. */
  async function pickDate(next: string) {
    if (next === date || saving) return;
    setSaving(true);
    const result = await queue.flush();
    setSaving(false);
    if (!result.ok) {
      setError(messageOf(result.error));
      return;
    }
    goTo(0);
    setDate(next);
  }

  function put(next: number) {
    setRaw(null);
    setError(null);
    setValues((current) => ({ ...current, [spec.key]: next }));
  }

  function type(text: string) {
    setRaw(text);
    setError(null);
    const parsed = parseEntry(spec, text);
    setValues((current) => ({ ...current, [spec.key]: parsed ?? undefined }));
  }

  function skip() {
    if (isQuestion) {
      // A question is skipped by simply not answering it; the API refuses the
      // submission later if the trainer marked it required, which is the one
      // place that knows whether it was.
      proceed(skipped);
      return;
    }
    const next = new Set(skipped).add(spec.key);
    setSkipped(next);
    proceed(next);
  }

  function advance() {
    if (isQuestion) {
      proceed(skipped);
      return;
    }
    if (!isNote) {
      // Nothing is assumed: a step is passed by answering it or skipping it.
      const problem = value === undefined ? 'اكتب رقمًا صحيحًا، أو تخطَّ هذا الحقل' : rangeProblem(spec, value);
      if (problem) {
        setError(problem);
        return;
      }
    }
    // Answering a field that was skipped earlier un-skips it.
    const next = new Set(skipped);
    next.delete(spec.key);
    setSkipped(next);
    proceed(next);
  }

  function proceed(nextSkipped: Set<FieldKey>) {
    if (step < total - 1) {
      save(buildPayload(date, values, note, nextSkipped, opened.current));
      goTo(step + 1);
      return;
    }
    void submit(nextSkipped);
  }

  function save(body: Record<string, unknown>) {
    const text = JSON.stringify(body);
    // A failed save is sent again even when this step added nothing to it.
    if (text === lastBody.current && saveState !== 'failed') return;
    // Nothing entered and nothing stored: don't open an empty day.
    if (lastBody.current === null && isEmptyPayload(body)) return;
    lastBody.current = text;
    queue.push(body);
  }

  async function submit(finalSkipped: Set<FieldKey>) {
    const body = buildPayload(date, values, note, finalSkipped, opened.current);
    const answered = Object.keys(answers).length > 0;

    // A day with no figures is empty only if the questions are empty too: a
    // trainee asked for nothing but their coach's questions has a complete
    // day without a single number in it.
    if (isEmptyPayload(body) && !answered) {
      setError('لم تسجّل شيئًا بعد — ارجع وأجب عن سؤال واحد على الأقل.');
      return;
    }

    setSaving(true);
    setError(null);
    if (!isEmptyPayload(body)) {
      save(body);
      const result = await queue.flush();
      if (!result.ok) {
        setSaving(false);
        const message = messageOf(result.error);
        setError(message);
        notify(message, 'bad');
        return;
      }
    }
    setSaving(false);
    // The trainer's daily questions, if this trainee has any and answered
    // any. Filed after the numbers and allowed to fail on its own: a failed
    // check-in must not discard a day of logging that already saved, so the
    // trainee is told and the day still counts.
    if (dailyFormId && questions.length > 0 && Object.keys(answers).length > 0) {
      try {
        await api.post(ApiRoutes.checkIns.submit(dailyFormId), {
          answers: Object.values(answers),
        });
      } catch (caught) {
        notify(
          caught instanceof ApiError ? caught.message : 'حُفظت أرقامك، ولم تُرسَل إجابات الأسئلة',
          'bad',
        );
      }
    }

    setSeconds(Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
    const row = logFor(latestRows.current, date);
    if (row) markFinished(row.id);
    setPhase('done');
  }

  function restart() {
    setPhase('steps');
    goTo(0);
    resume.current = false;
    seededFor.current = null;
    startedAt.current = Date.now();
  }

  if (logs.loading && !logs.data) return <Loading />;

  if (phase === 'done') {
    return <DoneScreen logs={logs.data ?? []} seconds={seconds} onEdit={restart} />;
  }

  return (
    // The wizard asks one number at a time; widening it would only push the
    // question and its control apart.
    <div className="flex min-h-0 flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-[520px]">
      <header className="flex flex-col gap-3.5 px-5 pt-5.5 pb-2.5">
        <div className="flex items-center gap-3">
          <button
            onClick={back}
            disabled={step === 0}
            title="السابق"
            aria-label="الخطوة السابقة"
            className="grid size-11 flex-none place-items-center rounded-full bg-surface-alt text-[18px] transition-colors hover:bg-border disabled:opacity-40"
          >
            &#8594;
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-text-muted">
              تسجيل {date === today ? 'اليوم' : 'أمس'} · خطوة <Num>{step + 1}</Num> من{' '}
              <Num>{total}</Num>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-alt">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${((step + 1) / total) * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Back-fill yesterday — the API allows editing today and yesterday. */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] font-semibold text-text-faint">تسجيل يوم:</span>
          <div className="flex gap-1.5 rounded-full bg-surface-alt p-1">
            {[
              { value: today, label: 'اليوم' },
              { value: yesterday, label: 'أمس' },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => void pickDate(option.value)}
                aria-pressed={date === option.value}
                className={cn(
                  'min-h-11 rounded-full px-4 text-[13px] font-semibold transition-colors',
                  date === option.value ? 'bg-accent text-accent-ink' : 'text-text-muted',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <span className="text-[12.5px] text-text-faint">{longDate(date)}</span>
        </div>

        <p aria-live="polite" className="min-h-5 text-[12.5px] font-semibold">
          {saveState === 'failed' ? (
            <span className="text-bad">لم تُحفظ الخطوة الأخيرة — سنعيد المحاولة مع الخطوة التالية.</span>
          ) : saveState === 'idle' ? null : (
            <span className="text-good">✓ محفوظ ووصل إلى مدربك — يمكنك الإكمال لاحقًا.</span>
          )}
        </p>

        {resumed && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-accent-tint px-4 py-2">
            <p className="text-[13.5px] font-semibold">أكملنا من حيث توقّفت.</p>
            <button
              onClick={() => goTo(0)}
              className="min-h-11 px-2 text-[13.5px] font-semibold underline underline-offset-4"
            >
              ابدأ من أول سؤال
            </button>
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-5 px-5 pt-2.5 pb-6 text-center">
        <div className="flex flex-col items-center gap-1.5">
          <span className="grid size-14 place-items-center rounded-full bg-accent-tint font-[family-name:var(--font-display)] text-[22px] font-bold text-accent-pressed">
            <Num>{step + 1}</Num>
          </span>
          <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-[1.2] font-bold">
            {isQuestion ? current.question.prompt : spec.question}
          </h1>
          <p className="text-[13.5px] text-text-muted">
            {isQuestion
              ? current.question.isRequired
                ? 'سؤال من مدربك'
                : 'سؤال من مدربك — اختياري'
              : hintFor(spec, plan.data)}
          </p>
        </div>

        {error && <ErrorNote message={error} />}

        {isQuestion ? (
          <div className="flex flex-col gap-3 text-right">
            <QuestionInput
              question={current.question}
              answer={answers[current.question.id]}
              onChange={(answer) =>
                setAnswers((all) => ({ ...all, [current.question.id]: answer }))
              }
            />
          </div>
        ) : isNote ? (
          <div className="flex flex-col gap-3">
            <textarea
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثال: نمت متأخرًا، وكان التمرين ثقيلًا بعض الشيء."
              className="resize-y rounded-[14px] border border-border bg-input-bg px-4.5 py-3.5 text-right text-[15.5px] leading-relaxed transition-colors placeholder:text-placeholder focus:border-accent-pressed focus:outline-none"
            />
            <div className="flex flex-wrap justify-center gap-2">
              {NOTE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  onClick={() => setNote((current) => (current ? `${current}، ${chip}` : chip))}
                  className="rounded-full border border-border bg-surface min-h-11 px-4 text-[14px] font-semibold text-text-2 transition-colors hover:border-accent-tint-3 hover:bg-accent-tint"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4.5">
            <div className="flex w-full items-center justify-center gap-3.5">
              <StepButton
                onClick={() => put(nudge(spec, value, -spec.step, previous))}
                label={`إنقاص ${spec.question}`}
              >
                −
              </StepButton>

              <div className="flex min-w-0 flex-1 flex-col items-center">
                <input
                  dir="ltr"
                  inputMode={spec.decimals === 0 ? 'numeric' : 'decimal'}
                  enterKeyHint="next"
                  autoComplete="off"
                  aria-label={spec.question}
                  placeholder="—"
                  value={raw ?? (value === undefined ? '' : formatValue(spec, value))}
                  onChange={(e) => type(e.target.value)}
                  onBlur={() => {
                    if (value !== undefined) setRaw(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') advance();
                  }}
                  className="w-full rounded-[14px] bg-transparent text-center font-[family-name:var(--font-display)] text-[62px] leading-[1.15] font-bold tabular-nums placeholder:text-placeholder focus:bg-surface focus:outline-none"
                />
                <span className="mt-1 text-[15px] font-semibold text-text-muted">{spec.unit}</span>
              </div>

              <StepButton
                onClick={() => put(nudge(spec, value, spec.step, previous))}
                label={`زيادة ${spec.question}`}
              >
                +
              </StepButton>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {spec.quick.map((delta) => (
                <button
                  key={delta}
                  dir="ltr"
                  onClick={() => put(nudge(spec, value, delta, previous))}
                  className="rounded-full border border-border bg-surface min-h-11 px-4.5 text-[14.5px] font-semibold text-text-2 tabular-nums transition-colors hover:border-accent-tint-3 hover:bg-accent-tint"
                >
                  {delta > 0 ? `+${delta}` : delta}
                </button>
              ))}
            </div>

            {/* The last reading is offered, never filled in: sending it has to
                be the client's own choice. */}
            {last === null ? (
              value === undefined && (
                <p className="text-[12.5px] text-text-faint">اكتب الرقم أو استخدم + و −</p>
              )
            ) : value === undefined ? (
              <button
                onClick={() => put(last)}
                className="min-h-11 rounded-full px-4 text-[13.5px] font-semibold text-accent-pressed underline underline-offset-4 transition-colors hover:bg-surface-alt"
              >
                نفس آخر تسجيل: <Num>{formatValue(spec, last)}</Num>
              </button>
            ) : (
              <p className="text-[12.5px] text-text-faint">
                آخر تسجيل: <Num>{formatValue(spec, last)}</Num>
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            onClick={advance}
            disabled={saving || (!isNote && !isQuestion && value === undefined && !raw)}
            className="h-[60px] rounded-full bg-accent font-[family-name:var(--font-display)] text-[20px] font-bold text-accent-ink shadow-[0_10px_24px_-12px_rgba(0,0,0,.45)] transition-colors hover:bg-accent-hover active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? 'جارٍ الإرسال…' : step === total - 1 ? 'انتهينا — أرسل إلى مدربي' : 'التالي'}
          </button>
          <button
            onClick={skip}
            disabled={saving}
            className="min-h-11 text-[14px] font-semibold text-text-muted transition-colors hover:text-accent-pressed"
          >
            {isQuestion ? 'تخطّي هذا السؤال' : 'تخطّي هذا الحقل'}
          </button>
        </div>
      </div>
    </div>
  );
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? (error.fieldMessages[0] ?? error.message) : 'تعذّر الحفظ';
}

function StepButton({
  children,
  onClick,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="grid size-[62px] flex-none place-items-center rounded-full bg-surface-alt text-[30px] font-bold transition-colors hover:bg-border"
    >
      {children}
    </button>
  );
}

function DoneScreen({
  logs,
  seconds,
  onEdit,
}: {
  logs: DailyLogView[];
  seconds: number;
  onEdit: () => void;
}) {
  const streak = computeStreak(logs);
  const dots = streakDots(logs);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4.5 px-6 pt-5 pb-7.5 text-center">
      <div className="grid size-23 place-items-center rounded-full bg-accent-tint">
        <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={palette.accent} strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12.5 9 17.5 20 6.5" />
        </svg>
      </div>

      <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-[1.2] font-bold text-balance">
        تم التسجيل في <Num>{seconds}</Num> ثانية
      </h1>

      <p className="max-w-[300px] text-[14.5px] leading-[1.7] text-text-muted">
        وصل إلى مدربك فورًا.
        {streak.length > 1 && (
          <>
            {' '}
            سلسلتك أصبحت{' '}
            {counted(streak.length, {
              one: 'يومًا واحدًا متتابعًا',
              two: 'يومين متتابعين',
              few: '# أيام متتابعة',
              many: '# يومًا متتابعًا',
            })}
            .
          </>
        )}
      </p>

      <div className="flex gap-1.5" role="img" aria-label={`سجّلت ${dots.filter(Boolean).length} من آخر 7 أيام`}>
        {dots.map((filled, index) => (
          <span
            key={index}
            className={cn('size-[26px] rounded-full', filled ? 'bg-accent' : 'bg-surface-alt')}
          />
        ))}
      </div>

      <div className="flex w-full max-w-[320px] flex-col gap-2.5">
        <Link
          href="/client"
          className="grid h-14 place-items-center rounded-full bg-accent font-[family-name:var(--font-display)] text-[19px] font-bold text-accent-ink transition-colors hover:bg-accent-hover"
        >
          رجوع للرئيسية
        </Link>
        <button
          onClick={onEdit}
          className="h-13 rounded-full border border-line text-[15px] font-semibold transition-colors hover:bg-surface-alt"
        >
          تعديل ما سجّلته
        </button>
      </div>
    </div>
  );
}
