import {
  ApiRoutes,
  type CheckInCadence,
  type CheckInFormView,
  type CheckInSchedule,
  type QuestionType,
} from '@wizzapp/shared';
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

/**
 * The trainer's forms.
 *
 * `forClientId` widens the list to include the forms belonging to that one
 * trainee as well as the shared templates. Without it the answer is templates
 * only, which is what the library wants.
 */
export function listForms(
  includeArchived = false,
  signal?: AbortSignal,
  forClientId?: string,
) {
  return api.get<CheckInFormView[]>(
    ApiRoutes.checkInForms.list,
    {
      ...(includeArchived ? { includeArchived: 'true' } : {}),
      ...(forClientId ? { forClientId } : {}),
    },
    signal,
  );
}

/* ── Cadence ───────────────────────────────────────────────────────────── */

/** What the trainer picks from, in the order a follow-up plan is built. */
export const CADENCE_OPTIONS: { value: CheckInCadence; label: string; hint: string }[] = [
  { value: 'DAILY', label: 'يومي', hint: 'يُسأل عنه كل يوم مع السجل اليومي' },
  { value: 'WEEKLY', label: 'أسبوعي', hint: 'مرة في الأسبوع، في يوم يختاره المدرب' },
  { value: 'EVERY_N_DAYS', label: 'كل عدة أيام', hint: 'دورة متكررة — كل عشرة أيام مثلًا' },
  { value: 'MONTHLY', label: 'شهري', hint: 'مرة في الشهر، في يوم يختاره المدرب' },
];

/**
 * A schedule as one readable line.
 *
 * Written as a sentence rather than as a label plus a value, because the two
 * halves do not agree in Arabic: «أسبوعي · الأحد» and «كل 10 أيام» need
 * different shapes, and gluing a label to a value produces something that
 * reads as a form field rather than as a plan.
 */
export function scheduleLabel(schedule: CheckInSchedule): string {
  switch (schedule.cadence) {
    case 'DAILY':
      return 'كل يوم';
    case 'WEEKLY':
      return `كل ${dayLabel(schedule.dueDayOfWeek)}`;
    case 'EVERY_N_DAYS':
      return schedule.intervalDays === 14
        ? 'كل أسبوعين'
        : schedule.intervalDays === 7
          ? 'كل أسبوع'
          : `كل ${schedule.intervalDays} أيام`;
    case 'MONTHLY':
      return `كل شهر، يوم ${schedule.dueDayOfMonth}`;
  }
}

/** A form can only be assigned once it has something to answer. */
export function isAssignable(form: CheckInFormView): boolean {
  return !form.isArchived && form.questions.some((question) => !question.isArchived);
}
