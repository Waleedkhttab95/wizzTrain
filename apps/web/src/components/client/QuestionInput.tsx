'use client';

import type { CheckInAnswerInput, ClientQuestionView } from '@wizzapp/shared';
import { Num } from '@/components/ui/Num';
import { cn } from '@/components/ui/cn';

/**
 * One check-in question, in whichever control its type calls for.
 *
 * Shared by the two places a trainee answers questions: the standalone
 * check-in wizard, and the daily log, which appends the trainer's own daily
 * questions after the built-in fields. One copy because a trainee should not
 * be able to tell which screen they are on from how a scale looks.
 */
export function QuestionInput({
  question,
  answer,
  onChange,
}: {
  question: ClientQuestionView;
  answer: CheckInAnswerInput | undefined;
  onChange: (value: CheckInAnswerInput) => void;
}) {
  const base = { questionId: question.id };

  if (question.type === 'TEXT') {
    return (
      <textarea
        rows={4}
        value={answer?.text ?? ''}
        onChange={(event) => onChange({ ...base, text: event.target.value })}
        placeholder="اكتب بحرّيتك — مدرّبك يقرأها."
        className="resize-y rounded-[14px] border border-border bg-input-bg px-4.5 py-3.5 text-right text-[15.5px] leading-relaxed transition-colors placeholder:text-placeholder focus:border-accent-pressed focus:outline-none"
      />
    );
  }

  if (question.type === 'NUMBER') {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <input
          type="number"
          inputMode="decimal"
          aria-label={question.prompt}
          value={answer?.number ?? ''}
          onChange={(event) =>
            onChange({
              ...base,
              number: event.target.value === '' ? undefined : Number(event.target.value),
            })
          }
          className="w-full rounded-[14px] border border-border bg-input-bg px-4.5 py-3.5 text-center text-[24px] font-bold transition-colors focus:border-accent-pressed focus:outline-none"
        />
        {/* The unit the trainer set, under the box rather than inside it: a
            trainee reading «سم» has to be sure it is not part of their answer. */}
        {question.unit && (
          <span className="text-[13px] font-semibold text-text-muted">{question.unit}</span>
        )}
      </div>
    );
  }

  if (question.type === 'SCALE') {
    const min = question.scaleMin ?? 1;
    const max = question.scaleMax ?? 5;
    const steps = Array.from({ length: max - min + 1 }, (_, index) => min + index);

    return (
      <div className="flex flex-wrap justify-center gap-2">
        {steps.map((value) => (
          <button
            key={value}
            onClick={() => onChange({ ...base, number: value })}
            aria-pressed={answer?.number === value}
            // The visible label is a bare digit; on its own it says nothing
            // about what scale it sits on.
            aria-label={`${value} من ${max}`}
            className={cn(
              'grid size-13 place-items-center rounded-full border text-[18px] font-bold transition-colors',
              answer?.number === value
                ? 'border-accent bg-accent text-accent-ink'
                : 'border-border bg-surface text-text-2 hover:border-accent-tint-3',
            )}
          >
            <Num>{value}</Num>
          </button>
        ))}
      </div>
    );
  }

  // The two choice types differ only in whether picking replaces or toggles.
  const picked = answer?.choices ?? [];
  const single = question.type === 'SINGLE_CHOICE';

  return (
    <div className="flex flex-col gap-2">
      {question.options.map((option) => {
        const on = picked.includes(option);
        return (
          <button
            key={option}
            onClick={() =>
              onChange({
                ...base,
                choices: single
                  ? [option]
                  : on
                    ? picked.filter((value) => value !== option)
                    : [...picked, option],
              })
            }
            aria-pressed={on}
            className={cn(
              'min-h-13 rounded-[14px] border px-4 py-3 text-[15.5px] font-semibold transition-colors',
              on
                ? 'border-accent-pressed bg-accent-tint text-accent-pressed'
                : 'border-border bg-surface text-text-2 hover:border-accent-tint-3',
            )}
          >
            {option}
          </button>
        );
      })}
      {!single && <p className="text-[12.5px] text-text-faint">يمكنك اختيار أكثر من إجابة</p>}
    </div>
  );
}
