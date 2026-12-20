import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CHECKIN_MAX_QUESTIONS,
  CHOICE_QUESTION_TYPES,
  type CheckInAssignmentView,
  type CheckInFormView,
  type CheckInQuestionView,
  type QuestionType,
} from '@wizzapp/shared';
import { CheckInsRepository } from './checkins.repository';
import { toAssignmentView, toFormView, toQuestionView } from './checkins.mapper';
import { AssignFormDto } from './dto/assign-form.dto';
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

@Injectable()
export class CheckInsService {
  constructor(private readonly repo: CheckInsRepository) {}

  /* ---------------------------------------------------------------- forms */

  async list(trainerId: string, includeArchived: boolean): Promise<CheckInFormView[]> {
    const rows = await this.repo.listForms(trainerId, includeArchived);
    return rows.map(toFormView);
  }

  async getOne(trainerId: string, formId: string): Promise<CheckInFormView> {
    return toFormView(await this.getOwnedOrThrow(trainerId, formId));
  }

  async create(trainerId: string, dto: SaveFormDto): Promise<CheckInFormView> {
    const row = await this.repo.createForm(trainerId, {
      title: dto.title,
      description: dto.description || null,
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
  ): Promise<CheckInAssignmentView> {
    const form = await this.getOwnedOrThrow(trainerId, dto.formId);

    if (form.isArchived) {
      throw new ConflictException('النموذج مؤرشف — فعّله قبل إسناده');
    }
    if (form.questions.filter((question) => !question.isArchived).length === 0) {
      throw new ConflictException('أضف سؤالًا واحدًا على الأقل قبل إسناد النموذج');
    }

    const row = await this.repo.upsertAssignment(clientId, dto.formId, {
      dueDayOfWeek: dto.dueDayOfWeek,
      isActive: dto.isActive ?? true,
    });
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
      await this.repo.upsertAssignment(clientId, formId, {
        dueDayOfWeek: assignment.dueDayOfWeek,
        isActive: false,
      });
      return { deactivated: true };
    }

    await this.repo.deleteAssignment(clientId, formId);
    return { deactivated: false };
  }

  /* --------------------------------------------------------------- shared */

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
