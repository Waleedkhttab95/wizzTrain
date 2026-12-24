import type {
  CheckInAnswerView,
  CheckInHistoryEntryView,
  CheckInSeriesView,
  ClientCheckInHistoryView,
} from '@wizzapp/shared';
import { scheduleOf } from './checkin-period';
import type { HistoryAssignmentRow, HistorySubmissionRow } from './checkins.select';

/**
 * How far back one check-in's history is read.
 *
 * A cap rather than everything, because the cost is per cadence and not per
 * trainee: a daily check-in a year old is 365 rows, and a profile that loads
 * every one of them to draw a trend line is a page that stops opening. 120 is
 * four months of a daily check-in, two years of a fortnightly one, and ten
 * years of a monthly one — past which a trainer is reading history, not
 * coaching, and wants an export rather than a profile tab.
 */
export const HISTORY_LIMIT = 120;

/**
 * One trainee's history for one assigned check-in.
 *
 * Two shapes come out of the same rows because a trainer reads them two ways.
 * `entries` is "what did they say last time", newest first, and carries every
 * answer whatever its type. `series` is "is the waist going down", one line
 * per numeric question, oldest first so it plots left to right — and it is
 * built here rather than in the browser so that a question archived halfway
 * through still contributes the points it earned before it was archived.
 */
export function buildHistory(
  assignment: HistoryAssignmentRow,
  submissions: HistorySubmissionRow[],
): ClientCheckInHistoryView {
  const questions = assignment.form.questions;
  const byId = new Map(questions.map((question) => [question.id, question]));

  const entries: CheckInHistoryEntryView[] = submissions.map((submission) => ({
    periodStart: toIso(submission.periodStart),
    submittedAt: submission.submittedAt.toISOString(),
    answers: submission.answers.flatMap((answer): CheckInAnswerView[] => {
      const question = byId.get(answer.questionId);
      // An answer whose question is gone cannot be rendered: there is nothing
      // to label it with. Only a deleted question produces this, and deleting
      // one is already refused once it has answers.
      if (!question) return [];
      return [
        {
          questionId: answer.questionId,
          prompt: question.prompt,
          type: question.type,
          text: answer.textValue,
          number: answer.numberValue,
          choices: answer.choiceValues,
          scaleMin: question.type === 'SCALE' ? question.scaleMin : null,
          scaleMax: question.type === 'SCALE' ? question.scaleMax : null,
          answered: true,
        },
      ];
    }),
  }));

  // Oldest first for plotting, which is the reverse of how `entries` reads.
  const chronological = [...submissions].reverse();

  const series: CheckInSeriesView[] = questions
    .filter((question) => question.type === 'NUMBER' || question.type === 'SCALE')
    .map((question) => ({
      questionId: question.id,
      prompt: question.prompt,
      unit: question.unit,
      points: chronological.flatMap((submission) => {
        const answer = submission.answers.find((a) => a.questionId === question.id);
        // A period they skipped is absent rather than zero. A zero would be
        // read as a measurement, and a line drawn through it would show a
        // collapse that never happened.
        if (!answer || answer.numberValue === null) return [];
        return [{ periodStart: toIso(submission.periodStart), value: answer.numberValue }];
      }),
    }))
    // A numeric question nobody has answered yet is not a trend.
    .filter((line) => line.points.length > 0);

  return {
    formId: assignment.formId,
    title: assignment.form.title,
    description: assignment.form.description,
    schedule: scheduleOf(assignment),
    isActive: assignment.isActive,
    series,
    entries,
  };
}

/** A `@db.Date` column back to the `YYYY-MM-DD` it was stored as. */
function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}
