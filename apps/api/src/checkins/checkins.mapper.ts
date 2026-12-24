import type { CheckInAssignmentView, CheckInFormView, CheckInQuestionView } from '@wizzapp/shared';
import { scheduleOf } from './checkin-period';
import type { AssignmentRow, FormRow, QuestionRow } from './checkins.select';

export function toQuestionView(row: QuestionRow): CheckInQuestionView {
  return {
    id: row.id,
    prompt: row.prompt,
    type: row.type,
    isRequired: row.isRequired,
    orderIndex: row.orderIndex,
    isArchived: row.isArchived,
    options: row.options,
    scaleMin: row.scaleMin,
    scaleMax: row.scaleMax,
    unit: row.unit,
    hasAnswers: row._count.answers > 0,
  };
}

export function toFormView(row: FormRow): CheckInFormView {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    isArchived: row.isArchived,
    questions: row.questions.map(toQuestionView),
    assignedCount: row._count.assignments,
    clientId: row.clientId,
    clientName: row.client?.name ?? null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toAssignmentView(row: AssignmentRow): CheckInAssignmentView {
  return {
    formId: row.formId,
    title: row.form.title,
    schedule: scheduleOf(row),
    isActive: row.isActive,
    isFormArchived: row.form.isArchived,
    clientId: row.form.clientId,
  };
}
