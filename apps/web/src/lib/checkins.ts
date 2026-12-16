import { ApiRoutes, type CheckInFormView, type QuestionType } from '@wizzapp/shared';
import { api } from './api';

/** Arabic for each question type, as the trainer picks it. */
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  TEXT: 'إجابة مكتوبة',
  NUMBER: 'رقم',
  SCALE: 'مقياس من… إلى…',
  SINGLE_CHOICE: 'اختيار واحد',
  MULTI_CHOICE: 'اختيار متعدد',
};

/**
 * The days of the week, in the order they are read here — the week picker
 * starts on Saturday because that is where a Gulf week starts, even though
 * the stored value is ISO (1 = Monday … 7 = Sunday).
 */
export const WEEK_DAYS: { value: number; label: string }[] = [
  { value: 6, label: 'السبت' },
  { value: 7, label: 'الأحد' },
  { value: 1, label: 'الاثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
];

export function dayLabel(value: number): string {
  return WEEK_DAYS.find((day) => day.value === value)?.label ?? '—';
}

export function listForms(includeArchived = false, signal?: AbortSignal) {
  return api.get<CheckInFormView[]>(
    ApiRoutes.checkInForms.list,
    includeArchived ? { includeArchived: 'true' } : {},
    signal,
  );
}

/** A form can only be assigned once it has something to answer. */
export function isAssignable(form: CheckInFormView): boolean {
  return !form.isArchived && form.questions.some((question) => !question.isArchived);
}
