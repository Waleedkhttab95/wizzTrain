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

/** A question as the client answers it — no editing metadata. */
export const clientQuestionSelect = {
  id: true,
  prompt: true,
  type: true,
  isRequired: true,
  options: true,
  scaleMin: true,
  scaleMax: true,
} satisfies Prisma.CheckInQuestionSelect;

/**
 * An active assignment with everything needed to present it: the form, and
 * its live questions in display order. Archived questions are filtered out
 * here rather than downstream, so nothing can accidentally ask one.
 */
export const pendingSelect = {
  formId: true,
  dueDayOfWeek: true,
  form: {
    select: {
      title: true,
      description: true,
      questions: {
        where: { isArchived: false },
        orderBy: { orderIndex: 'asc' },
        select: clientQuestionSelect,
      },
    },
  },
} satisfies Prisma.CheckInAssignmentSelect;

export const submissionSelect = {
  id: true,
  formId: true,
  submittedAt: true,
  answers: {
    select: {
      questionId: true,
      textValue: true,
      numberValue: true,
      choiceValues: true,
    },
  },
} satisfies Prisma.CheckInSubmissionSelect;

export type ClientQuestionRow = Prisma.CheckInQuestionGetPayload<{
  select: typeof clientQuestionSelect;
}>;
export type PendingRow = Prisma.CheckInAssignmentGetPayload<{ select: typeof pendingSelect }>;
export type SubmissionRow = Prisma.CheckInSubmissionGetPayload<{
  select: typeof submissionSelect;
}>;

/**
 * A submission as the trainer reads it: the answers, and the form's questions
 * so each answer arrives with the question it answers. Archived questions are
 * included here — a question retired after someone answered it still has to
 * be shown, or their answer loses its meaning.
 */
export const weeklySubmissionSelect = {
  formId: true,
  submittedAt: true,
  form: {
    select: {
      title: true,
      questions: {
        orderBy: { orderIndex: 'asc' },
        select: { ...clientQuestionSelect, isArchived: true },
      },
    },
  },
  answers: {
    select: {
      questionId: true,
      textValue: true,
      numberValue: true,
      choiceValues: true,
    },
  },
} satisfies Prisma.CheckInSubmissionSelect;

export const weeklyAssignmentSelect = {
  formId: true,
  form: { select: { title: true } },
} satisfies Prisma.CheckInAssignmentSelect;

export type WeeklySubmissionRow = Prisma.CheckInSubmissionGetPayload<{
  select: typeof weeklySubmissionSelect;
}>;
export type WeeklyAssignmentRow = Prisma.CheckInAssignmentGetPayload<{
  select: typeof weeklyAssignmentSelect;
}>;
