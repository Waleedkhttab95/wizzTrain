import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assignmentSelect,
  formSelect,
  pendingSelect,
  questionSelect,
  submissionSelect,
  weeklyAssignmentSelect,
  weeklySubmissionSelect,
  historyAssignmentSelect,
  historySubmissionSelect,
  type AssignmentRow,
  type HistoryAssignmentRow,
  type HistorySubmissionRow,
  type FormRow,
  type PendingRow,
  type QuestionRow,
  type SubmissionRow,
  type WeeklyAssignmentRow,
  type WeeklySubmissionRow,
} from './checkins.select';

/**
 * The cadence columns as one write. Four nullable fields rather than a union,
 * because this is the row: the service narrows the union into exactly this
 * shape, and the three columns a cadence does not own are written null so a
 * cadence change cannot leave a stale value behind to be misread later.
 */
export interface AssignmentWrite {
  cadence: Prisma.CheckInAssignmentCreateInput['cadence'];
  dueDayOfWeek: number | null;
  intervalDays: number | null;
  anchorDate: Date | null;
  dueDayOfMonth: number | null;
  isActive: boolean;
}

@Injectable()
export class CheckInsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /* ---------------------------------------------------------------- forms */

  /**
   * The trainer's forms.
   *
   * `forClientId` widens the list rather than narrowing it: the library shows
   * templates alone, but the picker on a trainee's profile has to offer both
   * the templates and the forms belonging to *that* trainee — and none of the
   * forms belonging to anybody else, which is the whole point of a per-trainee
   * form. Templates sort first so the shelf reads before the one-offs.
   */
  listForms(trainerId: string, includeArchived: boolean, forClientId?: string): Promise<FormRow[]> {
    return this.prisma.checkInForm.findMany({
      where: {
        trainerId,
        ...(includeArchived ? {} : { isArchived: false }),
        // With a trainee named, the shared templates plus that trainee's own
        // forms — what may be assigned to them. With none, everything the
        // trainer owns, because the library is also where the questions of a
        // per-trainee form get edited; filtering those out there would leave
        // a form a trainer made with nowhere to open it.
        //
        // `OR` rather than `{ in: [null, id] }`: Prisma's `in` does not take a
        // null alongside values, so the two cases are spelled out.
        ...(forClientId ? { OR: [{ clientId: null }, { clientId: forClientId }] } : {}),
      },
      orderBy: [{ isArchived: 'asc' }, { clientId: 'asc' }, { updatedAt: 'desc' }],
      select: formSelect,
    });
  }

  findFormForTrainer(id: string, trainerId: string): Promise<FormRow | null> {
    return this.prisma.checkInForm.findFirst({ where: { id, trainerId }, select: formSelect });
  }

  createForm(
    trainerId: string,
    data: { title: string; description: string | null; clientId: string | null },
  ) {
    return this.prisma.checkInForm.create({ data: { trainerId, ...data }, select: formSelect });
  }

  /**
   * Copy a form and every live question on it, in one transaction.
   *
   * Archived questions are left behind: they exist only to keep old answers
   * readable on the original, and a fresh copy has no old answers. Order
   * indexes are renumbered from zero for the same reason — a copy that
   * inherited gaps left by archived questions would sort correctly and read
   * as corrupt the first time somebody looked at the numbers.
   */
  duplicateForm(
    trainerId: string,
    sourceId: string,
    data: { title: string; clientId: string | null },
  ): Promise<FormRow> {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.checkInForm.findUniqueOrThrow({
        where: { id: sourceId },
        select: {
          description: true,
          questions: {
            where: { isArchived: false },
            orderBy: { orderIndex: 'asc' },
            select: {
              prompt: true,
              type: true,
              isRequired: true,
              options: true,
              scaleMin: true,
              scaleMax: true,
              unit: true,
            },
          },
        },
      });

      return tx.checkInForm.create({
        data: {
          trainerId,
          title: data.title,
          clientId: data.clientId,
          description: source.description,
          questions: {
            create: source.questions.map((q, index) => ({ ...q, orderIndex: index })),
          },
        },
        select: formSelect,
      });
    });
  }

  updateForm(id: string, data: Prisma.CheckInFormUpdateInput): Promise<FormRow> {
    return this.prisma.checkInForm.update({ where: { id }, data, select: formSelect });
  }

  async deleteForm(id: string): Promise<void> {
    await this.prisma.checkInForm.delete({ where: { id } });
  }

  countSubmissions(formId: string): Promise<number> {
    return this.prisma.checkInSubmission.count({ where: { formId } });
  }

  /* ------------------------------------------------------------ questions */

  findQuestion(id: string, formId: string): Promise<QuestionRow | null> {
    return this.prisma.checkInQuestion.findFirst({ where: { id, formId }, select: questionSelect });
  }

  /** Live questions only: an archived one keeps its slot but frees the budget. */
  countLiveQuestions(formId: string): Promise<number> {
    return this.prisma.checkInQuestion.count({ where: { formId, isArchived: false } });
  }

  /** One past the current highest, so a new question lands at the bottom. */
  async nextOrderIndex(formId: string): Promise<number> {
    const last = await this.prisma.checkInQuestion.findFirst({
      where: { formId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true },
    });
    return (last?.orderIndex ?? -1) + 1;
  }

  createQuestion(
    formId: string,
    data: Omit<Prisma.CheckInQuestionCreateInput, 'form'>,
  ): Promise<QuestionRow> {
    return this.prisma.checkInQuestion.create({
      data: { ...data, form: { connect: { id: formId } } },
      select: questionSelect,
    });
  }

  updateQuestion(id: string, data: Prisma.CheckInQuestionUpdateInput): Promise<QuestionRow> {
    return this.prisma.checkInQuestion.update({ where: { id }, data, select: questionSelect });
  }

  async deleteQuestion(id: string): Promise<void> {
    await this.prisma.checkInQuestion.delete({ where: { id } });
  }

  /* ---------------------------------------------------------- assignments */

  listAssignments(clientId: string): Promise<AssignmentRow[]> {
    return this.prisma.checkInAssignment.findMany({
      where: { clientId },
      // Cadence first, so the trainee's daily check-in heads the list and the
      // monthly one tails it — that is the order a trainer reads them in, and
      // `dueDayOfWeek` can no longer order the list because three of the four
      // cadences leave it null.
      orderBy: [{ isActive: 'desc' }, { cadence: 'asc' }, { createdAt: 'asc' }],
      select: assignmentSelect,
    });
  }

  /** Upsert by client + form, which is what makes re-assigning idempotent. */
  upsertAssignment(
    clientId: string,
    formId: string,
    data: AssignmentWrite,
  ): Promise<AssignmentRow> {
    return this.prisma.checkInAssignment.upsert({
      where: { clientId_formId: { clientId, formId } },
      create: { clientId, formId, ...data },
      update: data,
      select: assignmentSelect,
    });
  }

  findAssignment(clientId: string, formId: string): Promise<AssignmentRow | null> {
    return this.prisma.checkInAssignment.findUnique({
      where: { clientId_formId: { clientId, formId } },
      select: assignmentSelect,
    });
  }

  async deleteAssignment(clientId: string, formId: string): Promise<void> {
    await this.prisma.checkInAssignment.delete({
      where: { clientId_formId: { clientId, formId } },
    });
  }

  countSubmissionsFor(clientId: string, formId: string): Promise<number> {
    return this.prisma.checkInSubmission.count({ where: { clientId, formId } });
  }

  /* -------------------------------------------------------------- history */

  /**
   * Every assignment this trainee has, live or stopped, with its form's
   * questions. Stopped ones are included: a check-in the trainer switched off
   * last month still owns the answers given while it ran, and hiding the row
   * would hide them.
   */
  listAssignmentsWithQuestions(clientId: string): Promise<HistoryAssignmentRow[]> {
    return this.prisma.checkInAssignment.findMany({
      where: { clientId },
      orderBy: [{ isActive: 'desc' }, { cadence: 'asc' }, { createdAt: 'asc' }],
      select: historyAssignmentSelect,
    });
  }

  /**
   * This trainee's submissions against one form, newest period first.
   *
   * Capped rather than unbounded: a daily check-in a year old is 365 rows,
   * and a profile that loads them all to draw one trend line is a page that
   * stops opening. The cap is generous enough that a fortnightly check-in
   * shows four years and a daily one shows four months.
   */
  listSubmissionsFor(
    clientId: string,
    formId: string,
    take: number,
  ): Promise<HistorySubmissionRow[]> {
    return this.prisma.checkInSubmission.findMany({
      where: { clientId, formId },
      orderBy: { periodStart: 'desc' },
      take,
      select: historySubmissionSelect,
    });
  }

  /* --------------------------------------------------- a trainee's own set */

  /** Is this trainee on this trainer's roster? */
  async clientBelongsTo(clientId: string, trainerId: string): Promise<boolean> {
    const found = await this.prisma.client.findFirst({
      where: { id: clientId, trainerId },
      select: { id: true },
    });
    return found !== null;
  }

  /** Which built-in daily questions this trainee is asked. */
  async findDailyFields(clientId: string): Promise<string[] | null> {
    const row = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { dailyFields: true },
    });
    return row?.dailyFields ?? null;
  }

  async setDailyFields(clientId: string, fields: string[]): Promise<string[]> {
    const row = await this.prisma.client.update({
      where: { id: clientId },
      data: { dailyFields: fields },
      select: { dailyFields: true },
    });
    return row.dailyFields;
  }

  /* ------------------------------------------------------- the client side */

  /** Every live check-in this client owes, newest-assigned day first. */
  activeAssignments(clientId: string): Promise<PendingRow[]> {
    return this.prisma.checkInAssignment.findMany({
      where: { clientId, isActive: true, form: { isArchived: false } },
      orderBy: { dueDayOfWeek: 'asc' },
      select: pendingSelect,
    });
  }

  activeAssignment(clientId: string, formId: string): Promise<PendingRow | null> {
    return this.prisma.checkInAssignment.findFirst({
      where: { clientId, formId, isActive: true, form: { isArchived: false } },
      select: pendingSelect,
    });
  }

  /**
   * This trainee's submissions filed under any of these period starts.
   *
   * A list rather than one date, because the trainee's check-ins no longer
   * share a period: a daily one is filed under today, a fortnightly one under
   * the day its cycle opened. Asking for one date and matching every form
   * against it — which is what this did when everything was weekly — would
   * report a fortnightly check-in as unanswered on nine days out of ten.
   */
  submissionsIn(clientId: string, periodStarts: Date[]): Promise<SubmissionRow[]> {
    if (periodStarts.length === 0) return Promise.resolve([]);
    return this.prisma.checkInSubmission.findMany({
      where: { clientId, periodStart: { in: periodStarts } },
      select: submissionSelect,
    });
  }

  submission(clientId: string, formId: string, periodStart: Date): Promise<SubmissionRow | null> {
    return this.prisma.checkInSubmission.findUnique({
      where: { clientId_formId_periodStart: { clientId, formId, periodStart } },
      select: submissionSelect,
    });
  }

  /**
   * Files a week's answers, replacing anything already filed for it.
   *
   * One transaction, and the old answers go before the new ones arrive: a
   * second submission is a correction of the first, not an addition to it,
   * and a half-replaced set would read as a client who contradicted
   * themselves.
   */
  async replaceSubmission(
    clientId: string,
    formId: string,
    periodStart: Date,
    answers: {
      questionId: string;
      textValue: string | null;
      numberValue: number | null;
      choiceValues: string[];
    }[],
  ): Promise<SubmissionRow> {
    return this.prisma.$transaction(async (tx) => {
      const submission = await tx.checkInSubmission.upsert({
        where: { clientId_formId_periodStart: { clientId, formId, periodStart } },
        create: { clientId, formId, periodStart },
        update: { submittedAt: new Date() },
        select: { id: true },
      });

      await tx.checkInAnswer.deleteMany({ where: { submissionId: submission.id } });
      if (answers.length > 0) {
        await tx.checkInAnswer.createMany({
          data: answers.map((answer) => ({ ...answer, submissionId: submission.id })),
        });
      }

      return tx.checkInSubmission.findUniqueOrThrow({
        where: { id: submission.id },
        select: submissionSelect,
      });
    });
  }

  /* ------------------------------------------- the trainer's weekly read */

  submissionsForWeek(clientId: string, periodStart: Date): Promise<WeeklySubmissionRow[]> {
    return this.prisma.checkInSubmission.findMany({
      where: { clientId, periodStart },
      orderBy: { submittedAt: 'asc' },
      select: weeklySubmissionSelect,
    });
  }

  /**
   * The check-ins that were in force during a given week.
   *
   * `createdAt` bounds it: a form assigned this morning did not exist in
   * March, and reporting it as "not submitted" for March would invent a miss
   * the client never had.
   */
  assignmentsDuring(clientId: string, weekEndExclusive: Date): Promise<WeeklyAssignmentRow[]> {
    return this.prisma.checkInAssignment.findMany({
      where: {
        clientId,
        isActive: true,
        createdAt: { lt: weekEndExclusive },
        form: { isArchived: false },
      },
      orderBy: { dueDayOfWeek: 'asc' },
      select: weeklyAssignmentSelect,
    });
  }

  /** Touches the form so `updatedAt` tracks edits to its questions too. */
  async touchForm(formId: string): Promise<void> {
    await this.prisma.checkInForm.update({ where: { id: formId }, data: {} });
  }
}
