import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CheckInAnswerInput,
  ClientCheckInView,
  ClientQuestionView,
  PendingCheckInView,
} from '@wizzapp/shared';
import type { AppConfig } from '../config/app.config';
import { calendarDateIn, parseIsoDate } from '../common/utils/date.util';
import { TrainerSettingsService } from '../trainer-settings/trainer-settings.service';
import { validateAnswers } from './checkin-answers';
import { periodFor } from './checkin-period';
import { CheckInsRepository } from './checkins.repository';
import type { ClientQuestionRow, PendingRow, SubmissionRow } from './checkins.select';
import { SubmitCheckInDto } from './dto/submit-checkin.dto';

/**
 * The client's half of F9: what they owe this week, and answering it.
 *
 * Separate from `CheckInsService`, which is the trainer's. The two roles read
 * the same tables through different questions — the trainer asks "what am I
 * asking, and of whom", the client asks "what do I owe, and by when" — and
 * mixing them on one service is how a client ends up able to call something
 * meant for a trainer.
 */
@Injectable()
export class CheckInsClientService {
  constructor(
    private readonly repo: CheckInsRepository,
    private readonly settings: TrainerSettingsService,
    private readonly config: ConfigService,
  ) {}

  async pending(clientId: string): Promise<PendingCheckInView[]> {
    const [assignments, today, weekStartDay] = await Promise.all([
      this.repo.activeAssignments(clientId),
      Promise.resolve(this.today()),
      this.settings.weekStartDayForClient(clientId),
    ]);
    if (assignments.length === 0) return [];

    const period = periodFor(today, weekStartDay, assignments[0].dueDayOfWeek);
    const submissions = await this.repo.submissionsIn(clientId, parseIsoDate(period.periodStart));

    return assignments.map((assignment) =>
      this.toPending(
        assignment,
        periodFor(today, weekStartDay, assignment.dueDayOfWeek),
        submissions.find((submission) => submission.formId === assignment.formId) ?? null,
      ),
    );
  }

  async getOne(clientId: string, formId: string): Promise<ClientCheckInView> {
    const assignment = await this.repo.activeAssignment(clientId, formId);
    if (!assignment) throw new NotFoundException('ما عندك مراجعة بهذا النموذج');

    const weekStartDay = await this.settings.weekStartDayForClient(clientId);
    const period = periodFor(this.today(), weekStartDay, assignment.dueDayOfWeek);
    const submission = await this.repo.submission(
      clientId,
      formId,
      parseIsoDate(period.periodStart),
    );

    return {
      ...this.toPending(assignment, period, submission),
      questions: assignment.form.questions.map(toClientQuestion),
      answers: submission ? submission.answers.map(toAnswerInput) : [],
    };
  }

  /**
   * Files this week's answers.
   *
   * Re-submitting replaces the week rather than adding to it, so a client who
   * notices a mistake can simply send the form again. The period comes from
   * the server's clock, never from the request: a client cannot choose which
   * week their answers land in.
   */
  async submit(
    clientId: string,
    formId: string,
    dto: SubmitCheckInDto,
  ): Promise<ClientCheckInView> {
    const assignment = await this.repo.activeAssignment(clientId, formId);
    if (!assignment) throw new NotFoundException('ما عندك مراجعة بهذا النموذج');

    const weekStartDay = await this.settings.weekStartDayForClient(clientId);
    const period = periodFor(this.today(), weekStartDay, assignment.dueDayOfWeek);

    const rows = validateAnswers(assignment.form.questions, dto.answers);
    const submission = await this.repo.replaceSubmission(
      clientId,
      formId,
      parseIsoDate(period.periodStart),
      rows,
    );

    return {
      ...this.toPending(assignment, period, submission),
      questions: assignment.form.questions.map(toClientQuestion),
      answers: submission.answers.map(toAnswerInput),
    };
  }

  /** Today in the configured timezone — see `calendarDateIn`. */
  private today(): Date {
    return calendarDateIn(this.config.getOrThrow<AppConfig>('app').timezone);
  }

  private toPending(
    assignment: PendingRow,
    period: ReturnType<typeof periodFor>,
    submission: SubmissionRow | null,
  ): PendingCheckInView {
    return {
      formId: assignment.formId,
      title: assignment.form.title,
      description: assignment.form.description,
      // No dueDayOfWeek: `dueDate` is the same fact as a real date the client
      // can read, and two spellings of one thing drift.
      periodStart: period.periodStart,
      dueDate: period.dueDate,
      status: period.status,
      submittedAt: submission?.submittedAt.toISOString() ?? null,
      questionCount: assignment.form.questions.length,
    };
  }
}

function toClientQuestion(row: ClientQuestionRow): ClientQuestionView {
  return {
    id: row.id,
    prompt: row.prompt,
    type: row.type,
    isRequired: row.isRequired,
    options: row.options,
    scaleMin: row.scaleMin,
    scaleMax: row.scaleMax,
  };
}

/** A stored answer, back in the shape it was sent — so re-opening is an edit. */
function toAnswerInput(row: SubmissionRow['answers'][number]): CheckInAnswerInput {
  return {
    questionId: row.questionId,
    ...(row.textValue !== null && { text: row.textValue }),
    ...(row.numberValue !== null && { number: row.numberValue }),
    ...(row.choiceValues.length > 0 && { choices: row.choiceValues }),
  };
}
