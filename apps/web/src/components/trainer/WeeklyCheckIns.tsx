import type { CheckInAnswerView, WeeklyCheckInView } from '@wizzapp/shared';
import { Num } from '@/components/ui/Num';
import { shortDate, weekday } from '@/lib/format';

/**
 * What the client said this week, on the same screen as what their numbers
 * did (v0.5 §F8). A weight trend says what happened; the answers say why.
 *
 * Renders nothing when no check-in was in force that week — an empty card on
 * every past week, from before the feature existed, would be noise.
 */
export function WeeklyCheckIns({ checkIns }: { checkIns: WeeklyCheckInView[] }) {
  if (checkIns.length === 0) return null;

  return (
    <section className="flex flex-col gap-4 rounded-[16px] bg-surface p-6">
      <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold">
        ما قاله المتدرب
      </h2>

      <div className="flex flex-col gap-4">
        {checkIns.map((checkIn) => (
          <article key={checkIn.formId} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
              <h3 className="text-[16px] font-bold text-text">{checkIn.title}</h3>
              {checkIn.submittedAt ? (
                <p className="text-[12.5px] text-text-muted">
                  أرسلها {weekday(day(checkIn.submittedAt))} {shortDate(day(checkIn.submittedAt))}
                </p>
              ) : (
                // The whole reason this is a row and not an absence.
                <p className="rounded-full bg-warn-ghost px-3 py-1 text-[12.5px] font-semibold text-warn">
                  لم يُسلّم هذا الأسبوع
                </p>
              )}
            </div>

            {checkIn.answers.length > 0 && (
              <dl className="flex flex-col gap-2.5">
                {checkIn.answers.map((answer) => (
                  <div key={answer.questionId} className="flex flex-col gap-0.5">
                    <dt className="text-[13px] font-semibold text-text-muted">{answer.prompt}</dt>
                    <dd className="text-[15px] leading-relaxed text-text">
                      <AnswerValue answer={answer} />
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function AnswerValue({ answer }: { answer: CheckInAnswerView }) {
  if (!answer.answered) {
    return <span className="text-[14px] text-text-faint">تخطّاه</span>;
  }

  switch (answer.type) {
    case 'SCALE':
      return (
        <span className="font-bold">
          {/* A bare 4 does not say 4 out of what. */}
          <Num>{answer.number}</Num> من <Num>{answer.scaleMax}</Num>
        </span>
      );

    case 'NUMBER':
      return (
        <span className="font-bold">
          <Num>{answer.number}</Num>
        </span>
      );

    case 'TEXT':
      return <span className="whitespace-pre-wrap">{answer.text}</span>;

    default:
      return (
        <span className="flex flex-wrap gap-1.5">
          {answer.choices.map((choice) => (
            <span
              key={choice}
              className="rounded-full bg-accent-tint px-3 py-1 text-[13.5px] font-semibold text-accent-pressed"
            >
              {choice}
            </span>
          ))}
        </span>
      );
  }
}

/** The calendar day of a timestamp — the date formatters take `YYYY-MM-DD`. */
function day(timestamp: string): string {
  return timestamp.slice(0, 10);
}
