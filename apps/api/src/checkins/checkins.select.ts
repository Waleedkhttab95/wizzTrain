import { Prisma } from '@prisma/client';

/**
 * A question plus whether anybody has answered it. The count is not a
 * statistic — it is what decides whether the question may still be edited, so
 * every read of a question carries it.
 */
export const questionSelect = {
  id: true,
  prompt: true,
  type: true,
  isRequired: true,
  orderIndex: true,
  isArchived: true,
  options: true,
  scaleMin: true,
  scaleMax: true,
  _count: { select: { answers: true } },
} satisfies Prisma.CheckInQuestionSelect;

/**
 * A form with its questions in display order, and how many clients it is
 * assigned to — the trainer needs that before archiving one.
 */
export const formSelect = {
  id: true,
  title: true,
  description: true,
  isArchived: true,
  updatedAt: true,
  questions: { select: questionSelect, orderBy: { orderIndex: 'asc' } },
  _count: { select: { assignments: true } },
} satisfies Prisma.CheckInFormSelect;

export type QuestionRow = Prisma.CheckInQuestionGetPayload<{ select: typeof questionSelect }>;
export type FormRow = Prisma.CheckInFormGetPayload<{ select: typeof formSelect }>;

/** An assignment with just enough of its form to name it on screen. */
export const assignmentSelect = {
  formId: true,
  dueDayOfWeek: true,
  isActive: true,
  form: { select: { title: true, isArchived: true } },
} satisfies Prisma.CheckInAssignmentSelect;

export type AssignmentRow = Prisma.CheckInAssignmentGetPayload<{
  select: typeof assignmentSelect;
}>;
