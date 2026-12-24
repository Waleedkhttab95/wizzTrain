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
  unit: true,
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
  clientId: true,
  // Whose form it is, by name. Two trainees' copies of one template carry the
  // same title, so the id alone leaves the library ambiguous.
  client: { select: { name: true } },
  updatedAt: true,
  questions: { select: questionSelect, orderBy: { orderIndex: 'asc' } },
  _count: { select: { assignments: true } },
} satisfies Prisma.CheckInFormSelect;

export type QuestionRow = Prisma.CheckInQuestionGetPayload<{ select: typeof questionSelect }>;
export type FormRow = Prisma.CheckInFormGetPayload<{ select: typeof formSelect }>;

/** The four columns `scheduleOf` reads to rebuild one assignment's cadence. */
export const scheduleSelect = {
  cadence: true,
  dueDayOfWeek: true,
  intervalDays: true,
  anchorDate: true,
  dueDayOfMonth: true,
} satisfies Prisma.CheckInAssignmentSelect;

/** An assignment with just enough of its form to name it on screen. */
export const assignmentSelect = {
  formId: true,
  ...scheduleSelect,
  isActive: true,
  form: { select: { title: true, isArchived: true, clientId: true } },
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
  unit: true,
} satisfies Prisma.CheckInQuestionSelect;

/**
 * An active assignment with everything needed to present it: the form, and
 * its live questions in display order. Archived questions are filtered out
 * here rather than downstream, so nothing can accidentally ask one.
 */
export const pendingSelect = {
  formId: true,
  ...scheduleSelect,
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
  // The period is on the row because the trainee's check-ins no longer share
  // one: a submission has to say which period it belongs to for the pending
  // list to match it against the right assignment.
  periodStart: true,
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

/**
 * Every submission of one form by one trainee, oldest first, with the form's
 * questions attached so each answer arrives beside what it answered.
 *
 * Archived questions are included on purpose: a question retired last month
 * still owns the answers given before it was retired, and dropping it here
 * would blank those rows rather than explain them.
 */
export const historySubmissionSelect = {
  periodStart: true,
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

export type HistorySubmissionRow = Prisma.CheckInSubmissionGetPayload<{
  select: typeof historySubmissionSelect;
}>;

/** An assignment, its form's questions, and every submission against it. */
export const historyAssignmentSelect = {
  formId: true,
  ...scheduleSelect,
  isActive: true,
  form: {
    select: {
      title: true,
      description: true,
      questions: {
        orderBy: { orderIndex: 'asc' },
        select: { ...clientQuestionSelect, isArchived: true },
      },
    },
  },
} satisfies Prisma.CheckInAssignmentSelect;

export type HistoryAssignmentRow = Prisma.CheckInAssignmentGetPayload<{
  select: typeof historyAssignmentSelect;
}>;
