import { Injectable } from '@nestjs/common';
import type { CheckInAnswerView, WeeklyCheckInView } from '@wizzapp/shared';
import { CheckInsRepository } from './checkins.repository';
import type { WeeklySubmissionRow } from './checkins.select';

/**
 * Check-ins as they appear on the weekly summary (v0.5 §F8, phase 4d).
 *
 * This is the point of the feature: the trainer reads what the client said
 * next to what their numbers did, on one screen. Ownership is settled before
 * this is called — `SummaryService` has already run `assertCanAccess`.
 */
@Injectable()
export class CheckInsWeeklyService {
  constructor(private readonly repo: CheckInsRepository) {}

  /**
   * `periodStart` is the first day of the week, which is also the key a
   * submission is filed under; `weekEndExclusive` bounds which assignments
   * count as having been in force.
   */
  async forWeek(
    clientId: string,
    periodStart: Date,
    weekEndExclusive: Date,
  ): Promise<WeeklyCheckInView[]> {
    const [submissions, assignments] = await Promise.all([
      this.repo.submissionsForWeek(clientId, periodStart),
      this.repo.assignmentsDuring(clientId, weekEndExclusive),
    ]);

    const answered = new Set(submissions.map((submission) => submission.formId));

    return [
      ...submissions.map(toSubmittedView),
      // A form that was in force and never answered is a row, not an absence:
      // "did not check in" is the thing the trainer most needs to see.
      ...assignments
        .filter((assignment) => !answered.has(assignment.formId))
        .map((assignment) => ({
          formId: assignment.formId,
          title: assignment.form.title,
          submittedAt: null,
          answers: [],
        })),
    ];
  }
}

function toSubmittedView(submission: WeeklySubmissionRow): WeeklyCheckInView {
  const byQuestion = new Map(submission.answers.map((answer) => [answer.questionId, answer]));

  const answers: CheckInAnswerView[] = submission.form.questions
    // A question retired after someone answered it is still shown, or their
    // answer loses the thing it was an answer to. One retired before they
    // ever answered it is noise, and drops out.
    .filter((question) => !question.isArchived || byQuestion.has(question.id))
    .map((question) => {
      const answer = byQuestion.get(question.id);
      return {
        questionId: question.id,
        prompt: question.prompt,
        type: question.type,
        text: answer?.textValue ?? null,
        number: answer?.numberValue ?? null,
        choices: answer?.choiceValues ?? [],
        scaleMin: question.scaleMin,
        scaleMax: question.scaleMax,
        answered: answer !== undefined,
      };
    });

  return {
    formId: submission.formId,
    title: submission.form.title,
    submittedAt: submission.submittedAt.toISOString(),
    answers,
  };
}
