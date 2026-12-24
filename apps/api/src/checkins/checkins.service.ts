import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CHECKIN_MAX_QUESTIONS,
  CHOICE_QUESTION_TYPES,
  DAILY_FIELD_KEYS,
  type CheckInAssignmentView,
  type CheckInFormView,
  type CheckInQuestionView,
  type ClientCheckInHistoryView,
  type DailyFieldKey,
  type QuestionType,
} from '@wizzapp/shared';
import { CheckInsRepository, type AssignmentWrite } from './checkins.repository';
import { HISTORY_LIMIT, buildHistory } from './checkin-history';
import { toAssignmentView, toFormView, toQuestionView } from './checkins.mapper';
import { parseIsoDate } from '../common/utils/date.util';
import { AssignFormDto } from './dto/assign-form.dto';
import { DuplicateFormDto } from './dto/duplicate-form.dto';
import type { FormRow, QuestionRow } from './checkins.select';
import { SaveFormDto } from './dto/save-form.dto';
import { SaveQuestionDto } from './dto/save-question.dto';
import { UpdateFormDto } from './dto/update-form.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

/**
 * The fields a question may still change after somebody has answered it.
 * Everything else would rewrite what past answers meant — last month's "7"
 * would start reading against a different scale — so the API refuses.
 */
const EDITABLE_ONCE_ANSWERED = ['isRequired', 'orderIndex', 'isArchived'] as const;

/**
 * The cadence fields of an assignment, as the row rather than as the request.
 *
 * Every column a cadence does not own is written **null**, not left as it
 * was. A trainer switching a check-in from weekly to monthly would otherwise
 * leave `dueDayOfWeek` behind, and the next person to read the table — or to
 * write a query against it — would find a row that says both things.
 */
/**
 * The ten built-ins, always in the order they are asked rather than the order
 * they were ticked. Unknown keys are dropped: the DTO already refuses them on
 * the way in, and this is the backstop for a row written before a key was
 * renamed.
 */
function orderDailyFields(fields: string[]): DailyFieldKey[] {
  const chosen = new Set(fields);
  return DAILY_FIELD_KEYS.filter((key) => chosen.has(key));
}

export function assignmentWrite(
  dto: AssignFormDto,
  today: Date,
  isActive: boolean,
): AssignmentWrite {
  const blank = {
    dueDayOfWeek: null,
    intervalDays: null,
    anchorDate: null,
    dueDayOfMonth: null,
    isActive,
  };

  switch (dto.cadence) {
    case 'DAILY':
      return { ...blank, cadence: 'DAILY' };
    case 'WEEKLY':
      return { ...blank, cadence: 'WEEKLY', dueDayOfWeek: dto.dueDayOfWeek ?? 1 };
    case 'EVERY_N_DAYS':
      return {
        ...blank,
        cadence: 'EVERY_N_DAYS',
        intervalDays: dto.intervalDays ?? 14,
        // No anchor means "starting now", which is what a trainer setting up
        // a fortnightly check-in today means by it.
        anchorDate: dto.anchorDate ? parseIsoDate(dto.anchorDate.slice(0, 10)) : today,
      };
    case 'MONTHLY':
      return { ...blank, cadence: 'MONTHLY', dueDayOfMonth: dto.dueDayOfMonth ?? 1 };
  }
}

@Injectable()
export class CheckInsService {
  constructor(private readonly repo: CheckInsRepository) {}

  /* ---------------------------------------------------------------- forms */

  async list(
    trainerId: string,
    includeArchived: boolean,
    forClientId?: string,
  ): Promise<CheckInFormView[]> {
    if (forClientId) await this.assertOwnsClient(trainerId, forClientId);
    const rows = await this.repo.listForms(trainerId, includeArchived, forClientId);
    return rows.map(toFormView);
  }

  async getOne(trainerId: string, formId: string): Promise<CheckInFormView> {
    return toFormView(await this.getOwnedOrThrow(trainerId, formId));
  }

  async create(trainerId: string, dto: SaveFormDto): Promise<CheckInFormView> {
    if (dto.clientId) await this.assertOwnsClient(trainerId, dto.clientId);
    const row = await this.repo.createForm(trainerId, {
      title: dto.title,
      description: dto.description || null,
      clientId: dto.clientId ?? null,
    });
    return toFormView(row);
  }

  /**
   * Copies a form, optionally onto one trainee.
   *
   * This is "customize this check-in for this trainee": the trainer starts
   * from a template they already trust and gets a form only that trainee
   * uses. Nothing links the copy back to the original, which is deliberate —
   * see `DuplicateFormDto` for why an override layer was not the answer.
   */
  async duplicate(
    trainerId: string,
    formId: string,
    dto: DuplicateFormDto,
  ): Promise<CheckInFormView> {
    const source = await this.getOwnedOrThrow(trainerId, formId);
    if (dto.clientId) await this.assertOwnsClient(trainerId, dto.clientId);

    if (source.questions.filter((question) => !question.isArchived).length === 0) {
      throw new ConflictException('لا يوجد في النموذج أسئلة لنسخها');
    }

    const row = await this.repo.duplicateForm(trainerId, formId, {
      title: dto.title ?? `${source.title} — نسخة`,
      clientId: dto.clientId ?? null,
    });
    return toFormView(row);
  }

  async update(trainerId: string, formId: string, dto: UpdateFormDto): Promise<CheckInFormView> {
    await this.getOwnedOrThrow(trainerId, formId);
    const row = await this.repo.updateForm(formId, {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description || null }),
      ...(dto.isArchived !== undefined && { isArchived: dto.isArchived }),
    });
    return toFormView(row);
  }

  /**
   * Deletes a form that nobody has answered; archives one that has been.
   *
   * Returns which of the two happened, because the trainer pressed "delete"
   * and deserves to be told their form is still on the shelf.
   */
  async remove(trainerId: string, formId: string): Promise<{ archived: boolean }> {
    await this.getOwnedOrThrow(trainerId, formId);

    if ((await this.repo.countSubmissions(formId)) > 0) {
      await this.repo.updateForm(formId, { isArchived: true });
      return { archived: true };
    }

    await this.repo.deleteForm(formId);
    return { archived: false };
  }

  /* ------------------------------------------------------------ questions */

  async addQuestion(
    trainerId: string,
    formId: string,
    dto: SaveQuestionDto,
  ): Promise<CheckInQuestionView> {
    await this.getOwnedOrThrow(trainerId, formId);

    if ((await this.repo.countLiveQuestions(formId)) >= CHECKIN_MAX_QUESTIONS) {
      throw new ConflictException(
        `النموذج وصل الحد الأقصى — ${CHECKIN_MAX_QUESTIONS} أسئلة. احذف سؤالًا أو أرشفه قبل إضافة غيره`,
      );
    }

    const shape = this.shapeFor(dto.type, dto.options, dto.scaleMin, dto.scaleMax);
    const row = await this.repo.createQuestion(formId, {
      prompt: dto.prompt,
      type: dto.type,
      isRequired: dto.isRequired ?? true,
      orderIndex: await this.repo.nextOrderIndex(formId),
      ...shape,
    });
    return toQuestionView(row);
  }

  async updateQuestion(
    trainerId: string,
    formId: string,
    questionId: string,
    dto: UpdateQuestionDto,
  ): Promise<CheckInQuestionView> {
    await this.getOwnedOrThrow(trainerId, formId);
    const question = await this.questionOrThrow(questionId, formId);

    if (question._count.answers > 0) this.refuseFrozenEdit(dto);

    // The type decides the shape, so re-derive it whenever any of the three
    // moves — changing a SCALE's bounds must not leave stale options behind.
    const type = dto.type ?? question.type;
    const touchesShape =
      dto.type !== undefined ||
      dto.options !== undefined ||
      dto.scaleMin !== undefined ||
      dto.scaleMax !== undefined;

    const row = await this.repo.updateQuestion(questionId, {
      ...(dto.prompt !== undefined && { prompt: dto.prompt }),
      ...(dto.isRequired !== undefined && { isRequired: dto.isRequired }),
      ...(dto.orderIndex !== undefined && { orderIndex: dto.orderIndex }),
      ...(dto.isArchived !== undefined && { isArchived: dto.isArchived }),
      ...(touchesShape &&
        this.shapeFor(
          type,
          dto.options ?? question.options,
          dto.scaleMin ?? question.scaleMin ?? undefined,
          dto.scaleMax ?? question.scaleMax ?? undefined,
        )),
    });
    await this.repo.touchForm(formId);
    return toQuestionView(row);
  }

  /** Deletes an unanswered question; archives one that has answers. */
  async removeQuestion(
    trainerId: string,
    formId: string,
    questionId: string,
  ): Promise<{ archived: boolean }> {
    await this.getOwnedOrThrow(trainerId, formId);
    const question = await this.questionOrThrow(questionId, formId);

    if (question._count.answers > 0) {
      await this.repo.updateQuestion(questionId, { isArchived: true });
      await this.repo.touchForm(formId);
      return { archived: true };
    }

    await this.repo.deleteQuestion(questionId);
    await this.repo.touchForm(formId);
    return { archived: false };
  }

  /* ---------------------------------------------------------- assignments */

  async listAssignments(clientId: string): Promise<CheckInAssignmentView[]> {
    const rows = await this.repo.listAssignments(clientId);
    return rows.map(toAssignmentView);
  }

  /**
   * Assigns a form to a client, or moves the day on one already assigned.
   *
   * Idempotent by (client, form): the trainer dragging the same form onto the
   * same client twice is one assignment, not two. The form has to be the
   * trainer's own, and has to still be in use — assigning a retired form would
   * ask the client questions the trainer has stopped asking.
   */
  async assign(
    trainerId: string,
    clientId: string,
    dto: AssignFormDto,
    today: Date,
  ): Promise<CheckInAssignmentView> {
    const form = await this.getOwnedOrThrow(trainerId, dto.formId);
    await this.assertOwnsClient(trainerId, clientId);

    if (form.isArchived) {
      throw new ConflictException('النموذج مؤرشف — فعّله قبل إسناده');
    }
    if (form.questions.filter((question) => !question.isArchived).length === 0) {
      throw new ConflictException('أضف سؤالًا واحدًا على الأقل قبل إسناد النموذج');
    }
    // A form built for one trainee is theirs. Assigning it to a second one
    // would make an edit meant for the first silently change the second's
    // check-in, which is the exact thing a per-trainee form exists to prevent.
    if (form.clientId && form.clientId !== clientId) {
      throw new ConflictException('هذا النموذج مخصص لمتدرب آخر — انسخه قبل إسناده');
    }

    const row = await this.repo.upsertAssignment(
      clientId,
      dto.formId,
      assignmentWrite(dto, today, dto.isActive ?? true),
    );
    return toAssignmentView(row);
  }

  /**
   * Stops a check-in. Deactivates it when the client has already answered it
   * at least once, so those weeks keep the context that explains them, and
   * removes the row outright when they never did.
   */
  async unassign(
    trainerId: string,
    clientId: string,
    formId: string,
  ): Promise<{ deactivated: boolean }> {
    await this.getOwnedOrThrow(trainerId, formId);

    const assignment = await this.repo.findAssignment(clientId, formId);
    if (!assignment) throw new NotFoundException('النموذج غير مُسنَد لهذا المتدرب');

    if ((await this.repo.countSubmissionsFor(clientId, formId)) > 0) {
      // Keep the cadence exactly as it was: the row stops being asked for but
      // still explains the periods it produced, and rewriting its schedule
      // here would re-date a history nobody changed.
      await this.repo.upsertAssignment(clientId, formId, {
        cadence: assignment.cadence,
        dueDayOfWeek: assignment.dueDayOfWeek,
        intervalDays: assignment.intervalDays,
        anchorDate: assignment.anchorDate,
        dueDayOfMonth: assignment.dueDayOfMonth,
        isActive: false,
      });
      return { deactivated: true };
    }

    await this.repo.deleteAssignment(clientId, formId);
    return { deactivated: false };
  }

  /* -------------------------------------------------------------- history */

  /**
   * Everything this trainee's check-ins have produced, grouped by form.
   *
   * Grouped rather than interleaved by date: a trainee on a daily mood
   * question and a fortnightly set of measurements has two unrelated
   * histories, and one list sorted by date would make neither readable.
   */
  async history(clientId: string): Promise<ClientCheckInHistoryView[]> {
    const assignments = await this.repo.listAssignmentsWithQuestions(clientId);

    return Promise.all(
      assignments.map(async (assignment) =>
        buildHistory(
          assignment,
          await this.repo.listSubmissionsFor(clientId, assignment.formId, HISTORY_LIMIT),
        ),
      ),
    );
  }

  /* -------------------------------------------- a trainee's daily questions */

  async dailyFields(clientId: string): Promise<DailyFieldKey[]> {
    const fields = await this.repo.findDailyFields(clientId);
    if (fields === null) throw new NotFoundException('المتدرب غير موجود');
    return orderDailyFields(fields);
  }

  /**
   * Sets which built-in daily questions this trainee is asked.
   *
   * Stored in the canonical order rather than the order they arrived in, so
   * the wizard's steps never depend on the order a trainer happened to tick
   * the boxes — and so two trainees asked the same questions have the same
   * log.
   */
  async setDailyFields(clientId: string, fields: DailyFieldKey[]): Promise<DailyFieldKey[]> {
    const unique = orderDailyFields([...new Set(fields)]);
    return orderDailyFields(await this.repo.setDailyFields(clientId, unique));
  }

  /* --------------------------------------------------------------- shared */

  /**
   * A trainee named in a **body** rather than in the path.
   *
   * The controllers under `/clients/:clientId/…` are already guarded by
   * `ClientAccessService`. These are the two that are not: creating or
   * duplicating a form onto a trainee happens under `/checkin-forms`, where
   * the trainee is a field, and without this a trainer could file a form
   * against somebody else's trainee. 404, not 403, so the id cannot be probed.
   */
  private async assertOwnsClient(trainerId: string, clientId: string): Promise<void> {
    if (!(await this.repo.clientBelongsTo(clientId, trainerId))) {
      throw new NotFoundException('المتدرب غير موجود');
    }
  }

  private async getOwnedOrThrow(trainerId: string, formId: string): Promise<FormRow> {
    const form = await this.repo.findFormForTrainer(formId, trainerId);
    if (!form) throw new NotFoundException('النموذج غير موجود');
    return form;
  }

  private async questionOrThrow(questionId: string, formId: string): Promise<QuestionRow> {
    const question = await this.repo.findQuestion(questionId, formId);
    if (!question) throw new NotFoundException('السؤال غير موجود');
    return question;
  }

  private refuseFrozenEdit(dto: UpdateQuestionDto): void {
    const moved = Object.keys(dto).filter(
      (key) => !(EDITABLE_ONCE_ANSWERED as readonly string[]).includes(key),
    );
    if (moved.length > 0) {
      throw new ConflictException(
        'على هذا السؤال إجابات، فلم يعد نصه ولا نوعه ولا خياراته قابلًا للتغيير — أرشفه وأضف سؤالًا جديدًا',
      );
    }
  }

  /**
   * The three shape columns, derived from the type rather than from whatever
   * the caller happened to send. A question is one of its types and nothing
   * else: a TEXT question carries no options, a SCALE carries no options
   * either, and neither keeps bounds it cannot use.
   */
  private shapeFor(
    type: QuestionType,
    options: string[] | undefined,
    scaleMin: number | undefined,
    scaleMax: number | undefined,
  ): { options: string[]; scaleMin: number | null; scaleMax: number | null } {
    if (CHOICE_QUESTION_TYPES.includes(type)) {
      const cleaned = (options ?? []).map((option) => option.trim()).filter(Boolean);
      if (new Set(cleaned).size !== cleaned.length) {
        throw new BadRequestException('يوجد خيار مكرر');
      }
      return { options: cleaned, scaleMin: null, scaleMax: null };
    }

    if (type === 'SCALE') {
      if (scaleMin === undefined || scaleMax === undefined) {
        throw new BadRequestException('حدّد أصغر وأكبر قيمة للمقياس');
      }
      if (scaleMin >= scaleMax) {
        throw new BadRequestException('أصغر قيمة يجب أن تكون أقل من أكبر قيمة');
      }
      return { options: [], scaleMin, scaleMax };
    }

    return { options: [], scaleMin: null, scaleMax: null };
  }
}
