'use client';

import {
  CHECKIN_MAX_OPTIONS,
  CHECKIN_MIN_OPTIONS,
  CHECKIN_SCALE_LIMITS,
  CHOICE_QUESTION_TYPES,
  QUESTION_TYPES,
  type CheckInQuestionView,
  type QuestionType,
} from '@wizzapp/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Select } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { QUESTION_TYPE_LABELS } from '@/lib/checkins';

export interface QuestionDraft {
  prompt: string;
  type: QuestionType;
  isRequired: boolean;
  options: string[];
  scaleMin: number;
  scaleMax: number;
  /** `NUMBER` only: «سم», «كجم». Empty means the figure stands alone. */
  unit: string;
}

const BLANK: QuestionDraft = {
  prompt: '',
  type: 'TEXT',
  isRequired: true,
  options: ['', ''],
  scaleMin: 1,
  scaleMax: 5,
  unit: '',
};

export function draftFrom(question: CheckInQuestionView | null): QuestionDraft {
  if (!question) return { ...BLANK, options: ['', ''] };
  return {
    prompt: question.prompt,
    type: question.type,
    isRequired: question.isRequired,
    options: question.options.length > 0 ? [...question.options] : ['', ''],
    scaleMin: question.scaleMin ?? 1,
    scaleMax: question.scaleMax ?? 5,
    unit: question.unit ?? '',
  };
}

/**
 * Writing or editing one question.
 *
 * A question that already has answers is frozen apart from whether it is
 * required — the API refuses the rest with a 409, so the inputs say so rather
 * than letting the trainer type into a field that will be rejected.
 */
export function CheckInQuestionEditor({
  open,
  question,
  busy,
  onClose,
  onSave,
}: {
  open: boolean;
  question: CheckInQuestionView | null;
  busy: boolean;
  onClose: () => void;
  onSave: (draft: QuestionDraft) => void;
}) {
  const [draft, setDraft] = useState<QuestionDraft>(() => draftFrom(question));
  const [shownFor, setShownFor] = useState<string | null>(question?.id ?? null);

  // Re-seed when the dialog is pointed at a different question.
  const key = question?.id ?? 'new';
  if (shownFor !== key) {
    setShownFor(key);
    setDraft(draftFrom(question));
  }

  const frozen = question?.hasAnswers ?? false;
  const isChoice = CHOICE_QUESTION_TYPES.includes(draft.type);

  function submit(event: FormEvent) {
    event.preventDefault();
    onSave(draft);
  }

  function setOption(index: number, value: string) {
    setDraft((d) => ({ ...d, options: d.options.map((o, i) => (i === index ? value : o)) }));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={question ? 'تعديل السؤال' : 'سؤال جديد'}
      footer={
        <div className="flex gap-2">
          <Button type="submit" form="question-form" loading={busy}>
            حفظ
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
        </div>
      }
    >
      <form id="question-form" onSubmit={submit} className="flex flex-col gap-4">
        {frozen && (
          <p className="rounded-[10px] bg-surface px-3 py-2 text-[13px] leading-relaxed text-text-muted">
            على هذا السؤال إجابات، فلم يعد نصه ولا نوعه قابلًا للتغيير — فلو تغيّر، أصبحت إجابات
            الأسابيع الماضية مقروءة على سؤال آخر. أرشفه وأضف سؤالًا جديدًا بدله.
          </p>
        )}

        <Field
          label="نص السؤال"
          placeholder="كيف كان نومك هذا الأسبوع؟"
          value={draft.prompt}
          disabled={frozen}
          required
          onChange={(event) => setDraft({ ...draft, prompt: event.target.value })}
        />

        <Select
          label="نوع الإجابة"
          value={draft.type}
          disabled={frozen}
          onChange={(event) => setDraft({ ...draft, type: event.target.value as QuestionType })}
        >
          {QUESTION_TYPES.map((type) => (
            <option key={type} value={type}>
              {QUESTION_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>

        {isChoice && (
          <fieldset className="flex flex-col gap-2" disabled={frozen}>
            <legend className="pb-1 text-[13px] font-semibold text-text">الخيارات</legend>
            {draft.options.map((option, index) => (
              <Field
                key={index}
                label={`الخيار ${index + 1}`}
                value={option}
                onChange={(event) => setOption(index, event.target.value)}
              />
            ))}
            <div className="flex gap-2">
              {draft.options.length < CHECKIN_MAX_OPTIONS && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDraft({ ...draft, options: [...draft.options, ''] })}
                >
                  + خيار
                </Button>
              )}
              {draft.options.length > CHECKIN_MIN_OPTIONS && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDraft({ ...draft, options: draft.options.slice(0, -1) })}
                >
                  احذف الأخير
                </Button>
              )}
            </div>
          </fieldset>
        )}

        {draft.type === 'NUMBER' && (
          <Field
            label="وحدة القياس"
            hint="اختيارية — «سم» أو «كجم» مثلًا. بدونها يبقى الرقم مجرّدًا، ولا يُقرأ بعد شهر."
            placeholder="سم"
            maxLength={12}
            value={draft.unit}
            disabled={frozen}
            onChange={(event) => setDraft({ ...draft, unit: event.target.value })}
          />
        )}

        {draft.type === 'SCALE' && (
          <div className="flex gap-3">
            <Field
              label="من"
              type="number"
              className="flex-1"
              min={CHECKIN_SCALE_LIMITS.min}
              max={CHECKIN_SCALE_LIMITS.max}
              value={draft.scaleMin}
              disabled={frozen}
              onChange={(event) => setDraft({ ...draft, scaleMin: Number(event.target.value) })}
            />
            <Field
              label="إلى"
              type="number"
              className="flex-1"
              min={CHECKIN_SCALE_LIMITS.min}
              max={CHECKIN_SCALE_LIMITS.max}
              value={draft.scaleMax}
              disabled={frozen}
              onChange={(event) => setDraft({ ...draft, scaleMax: Number(event.target.value) })}
            />
          </div>
        )}

        <label className="flex items-center gap-2 text-[14px] text-text">
          <input
            type="checkbox"
            checked={draft.isRequired}
            onChange={(event) => setDraft({ ...draft, isRequired: event.target.checked })}
            className="size-4 accent-ink"
          />
          إجابة إجبارية
        </label>
      </form>
    </Modal>
  );
}
