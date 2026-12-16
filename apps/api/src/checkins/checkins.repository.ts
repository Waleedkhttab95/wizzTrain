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
  type AssignmentRow,
  type FormRow,
  type PendingRow,
  type QuestionRow,
  type SubmissionRow,
  type WeeklyAssignmentRow,
  type WeeklySubmissionRow,
} from './checkins.select';

@Injectable()
export class CheckInsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /* ---------------------------------------------------------------- forms */

  listForms(trainerId: string, includeArchived: boolean): Promise<FormRow[]> {
    return this.prisma.checkInForm.findMany({
      where: { trainerId, ...(includeArchived ? {} : { isArchived: false }) },
      orderBy: [{ isArchived: 'asc' }, { updatedAt: 'desc' }],
      select: formSelect,
    });
  }

  findFormForTrainer(id: string, trainerId: string): Promise<FormRow | null> {
    return this.prisma.checkInForm.findFirst({ where: { id, trainerId }, select: formSelect });
  }

  createForm(trainerId: string, data: { title: string; description: string | null }) {
    return this.prisma.checkInForm.create({ data: { trainerId, ...data }, select: formSelect });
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
      orderBy: [{ isActive: 'desc' }, { dueDayOfWeek: 'asc' }],
      select: assignmentSelect,
    });
  }

  /** Upsert by client + form, which is what makes re-assigning idempotent. */
  upsertAssignment(
    clientId: string,
    formId: string,
    data: { dueDayOfWeek: number; isActive: boolean },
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

  submissionsIn(clientId: string, periodStart: Date): Promise<SubmissionRow[]> {
    return this.prisma.checkInSubmission.findMany({
      where: { clientId, periodStart },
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
