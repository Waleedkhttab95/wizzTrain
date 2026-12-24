'use client';

import {
  ApiRoutes,
  type CheckInAnswerInput,
  type ClientCheckInView,
  type ClientQuestionView,
} from '@wizzapp/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ErrorNote, Loading } from '@/components/ui/Feedback';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';
import { QuestionInput } from '@/components/client/QuestionInput';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { longDate } from '@/lib/format';

/** Answers in flight, keyed by question. */
type Draft = Record<string, CheckInAnswerInput>;

function seed(answers: CheckInAnswerInput[]): Draft {
  return Object.fromEntries(answers.map((answer) => [answer.questionId, answer]));
}

/** Whether a question has been answered well enough to move past it. */
function answered(question: ClientQuestionView, answer: CheckInAnswerInput | undefined): boolean {
  if (!answer) return false;
  switch (question.type) {
    case 'TEXT':
      return (answer.text ?? '').trim().length > 0;
    case 'NUMBER':
    case 'SCALE':
      return typeof answer.number === 'number';
    default:
      return (answer.choices ?? []).length > 0;
  }
}

/**
 * One check-in, one question at a time.
 *
 * The shape is the daily log's on purpose: it is the part of the app trainees
 * actually finish, and a weekly review that looks like a form will be skipped
 * the way forms are.
 */
export default function CheckInWizardPage() {
  const params = useParams<{ formId: string }>();
  const formId = params.formId;
  const { notify } = useToast();

  const checkIn = useApi<ClientCheckInView>(
    (signal) => api.get<ClientCheckInView>(ApiRoutes.checkIns.byForm(formId), undefined, signal),
    [formId],
  );

  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const questions = useMemo(() => checkIn.data?.questions ?? [], [checkIn.data]);

  // Seed once from whatever was already sent this week, so re-opening the
  // check-in is an edit rather than a blank page.
  const answers = draft ?? seed(checkIn.data?.answers ?? []);

  function set(questionId: string, value: CheckInAnswerInput) {
    setDraft({ ...answers, [questionId]: value });
    setError(null);
  }

  async function submit(final: Draft) {
    setSaving(true);
    setError(null);
    try {
      await api.post(ApiRoutes.checkIns.submit(formId), { answers: Object.values(final) });
      notify('وصلت مراجعتك للمدرب');
      setDone(true);
    } catch (caught) {
      const message =
        caught instanceof ApiError ? (caught.fieldMessages[0] ?? caught.message) : 'تعذّر الإرسال';
      setError(message);
      notify(message, 'bad');
    } finally {
      setSaving(false);
    }
  }

  if (checkIn.loading && !checkIn.data) return <Loading />;
  if (checkIn.error) return <ErrorNote message={checkIn.error.message} onRetry={checkIn.reload} />;
  if (!checkIn.data) return null;

  if (done) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-accent-tint text-[30px]">
          ✓
        </span>
        <h1 className="font-[family-name:var(--font-display)] text-[26px] font-bold">
          وصلت مراجعتك
        </h1>
        <p className="text-[14px] leading-relaxed text-text-muted">
          {/* No mention of "the week": this same screen now serves a
              fortnightly set of measurements and a monthly review. */}
          مدرّبك يراها مع أرقامك. ويمكنك تعديلها ما دامت هذه الفترة مفتوحة.
        </p>
        <div className="flex gap-2 pt-2">
          <Link
            href="/client"
            className="min-h-11 rounded-full bg-accent px-5 py-2.5 text-[14px] font-semibold text-accent-ink"
          >
            رجوع للرئيسية
          </Link>
          <button
            onClick={() => {
              setDone(false);
              setStep(0);
            }}
            className="min-h-11 rounded-full border border-border px-5 py-2.5 text-[14px] font-semibold text-text-2"
          >
            تعديل
          </button>
        </div>
      </div>
    );
  }

  const question = questions[step];
  if (!question) return null;

  const total = questions.length;
  const current = answers[question.id];
  const isLast = step === total - 1;
  const canAdvance = answered(question, current) || !question.isRequired;

  function next() {
    const withoutBlank = { ...answers };
    if (!answered(question, current)) delete withoutBlank[question.id];

    if (isLast) {
      void submit(withoutBlank);
      return;
    }
    setDraft(withoutBlank);
    setStep(step + 1);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-[520px]">
      <header className="flex flex-col gap-3.5 px-5 pt-5.5 pb-2.5">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setStep(Math.max(0, step - 1))}
            disabled={step === 0}
            title="السابق"
            aria-label="السؤال السابق"
            className="grid size-11 flex-none place-items-center rounded-full bg-surface-alt text-[18px] transition-colors hover:bg-border disabled:opacity-40"
          >
            &#8594;
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-text-muted">
              {checkIn.data.title} · سؤال <Num>{step + 1}</Num> من <Num>{total}</Num>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-alt">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${((step + 1) / total) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <p className="text-[12.5px] text-text-faint">
          {checkIn.data.status === 'OVERDUE' ? 'كانت موعدها' : 'موعدها'}{' '}
          {longDate(checkIn.data.dueDate)}
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-5 px-5 pt-2.5 pb-6 text-center">
        <div className="flex flex-col items-center gap-1.5">
          <span className="grid size-14 place-items-center rounded-full bg-accent-tint font-[family-name:var(--font-display)] text-[22px] font-bold text-accent-pressed">
            <Num>{step + 1}</Num>
          </span>
          <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-[1.2] font-bold">
            {question.prompt}
          </h1>
          {!question.isRequired && <p className="text-[13.5px] text-text-muted">اختياري</p>}
        </div>

        {error && <ErrorNote message={error} />}

        <QuestionInput
          question={question}
          answer={current}
          onChange={(value) => set(question.id, value)}
        />

        <div className="flex flex-col gap-2">
          <button
            onClick={next}
            disabled={!canAdvance || saving}
            className="min-h-13 rounded-full bg-accent px-6 py-3.5 text-[16px] font-bold text-accent-ink transition-colors disabled:opacity-40"
          >
            {saving ? 'جارٍ الإرسال…' : isLast ? 'إرسال للمدرب' : 'التالي'}
          </button>
          {!question.isRequired && (
            <button
              onClick={next}
              disabled={saving}
              className="min-h-11 text-[14px] font-semibold text-text-muted"
            >
              تخطّي هذا السؤال
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
