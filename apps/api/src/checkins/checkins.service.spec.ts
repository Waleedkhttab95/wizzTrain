import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CHECKIN_MAX_QUESTIONS } from '@wizzapp/shared';
import { CheckInsRepository } from './checkins.repository';
import { CheckInsService } from './checkins.service';
import type { AssignmentRow, FormRow, QuestionRow } from './checkins.select';

const question = (over: Partial<QuestionRow> = {}): QuestionRow =>
  ({
    id: 'q-1',
    prompt: 'كيف كان نومك هذا الأسبوع؟',
    type: 'SCALE',
    isRequired: true,
    orderIndex: 0,
    isArchived: false,
    options: [],
    scaleMin: 1,
    scaleMax: 5,
    _count: { answers: 0 },
    ...over,
  }) as QuestionRow;

const form = (over: Partial<FormRow> = {}): FormRow =>
  ({
    id: 'form-1',
    title: 'مراجعة الأسبوع',
    description: null,
    isArchived: false,
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    questions: [question()],
    _count: { assignments: 2 },
    ...over,
  }) as FormRow;

const assignment = (over: Partial<AssignmentRow> = {}): AssignmentRow =>
  ({
    formId: 'form-1',
    dueDayOfWeek: 7,
    isActive: true,
    form: { title: 'مراجعة الأسبوع', isArchived: false },
    ...over,
  }) as AssignmentRow;

describe('CheckInsService', () => {
  let service: CheckInsService;
  let repo: jest.Mocked<CheckInsRepository>;

  beforeEach(async () => {
    repo = {
      listForms: jest.fn().mockResolvedValue([form()]),
      findFormForTrainer: jest.fn().mockResolvedValue(form()),
      createForm: jest.fn().mockResolvedValue(form()),
      updateForm: jest.fn().mockResolvedValue(form()),
      deleteForm: jest.fn().mockResolvedValue(undefined),
      countSubmissions: jest.fn().mockResolvedValue(0),
      findQuestion: jest.fn().mockResolvedValue(question()),
      countLiveQuestions: jest.fn().mockResolvedValue(0),
      nextOrderIndex: jest.fn().mockResolvedValue(3),
      createQuestion: jest.fn().mockResolvedValue(question()),
      updateQuestion: jest.fn().mockResolvedValue(question()),
      deleteQuestion: jest.fn().mockResolvedValue(undefined),
      touchForm: jest.fn().mockResolvedValue(undefined),
      listAssignments: jest.fn().mockResolvedValue([]),
      upsertAssignment: jest.fn().mockResolvedValue(assignment()),
      findAssignment: jest.fn().mockResolvedValue(assignment()),
      deleteAssignment: jest.fn().mockResolvedValue(undefined),
      countSubmissionsFor: jest.fn().mockResolvedValue(0),
    } as unknown as jest.Mocked<CheckInsRepository>;

    const module = await Test.createTestingModule({
      providers: [CheckInsService, { provide: CheckInsRepository, useValue: repo }],
    }).compile();

    service = module.get(CheckInsService);
  });

  describe('ownership', () => {
    it('treats another trainer’s form as missing rather than forbidden', async () => {
      repo.findFormForTrainer.mockResolvedValue(null);
      await expect(service.getOne('trainer-2', 'form-1')).rejects.toThrow(NotFoundException);
    });

    it('refuses a question that belongs to a different form', async () => {
      repo.findQuestion.mockResolvedValue(null);
      await expect(
        service.updateQuestion('trainer-1', 'form-1', 'q-9', { isRequired: false }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleting', () => {
    it('deletes a form nobody has answered', async () => {
      repo.countSubmissions.mockResolvedValue(0);
      await expect(service.remove('trainer-1', 'form-1')).resolves.toEqual({ archived: false });
      expect(repo.deleteForm).toHaveBeenCalledWith('form-1');
    });

    it('archives a form that has submissions, so past weeks keep their questions', async () => {
      repo.countSubmissions.mockResolvedValue(4);
      await expect(service.remove('trainer-1', 'form-1')).resolves.toEqual({ archived: true });
      expect(repo.deleteForm).not.toHaveBeenCalled();
      expect(repo.updateForm).toHaveBeenCalledWith('form-1', { isArchived: true });
    });

    it('archives an answered question instead of deleting it', async () => {
      repo.findQuestion.mockResolvedValue(
        question({ _count: { answers: 2 } } as Partial<QuestionRow>),
      );
      await expect(service.removeQuestion('trainer-1', 'form-1', 'q-1')).resolves.toEqual({
        archived: true,
      });
      expect(repo.deleteQuestion).not.toHaveBeenCalled();
    });
  });

  describe('a question that already has answers', () => {
    beforeEach(() => {
      repo.findQuestion.mockResolvedValue(
        question({ _count: { answers: 1 } } as Partial<QuestionRow>),
      );
    });

    it.each([
      ['the prompt', { prompt: 'سؤال آخر' }],
      ['the type', { type: 'TEXT' as const }],
      ['the options', { options: ['أ', 'ب'] }],
      ['the scale', { scaleMin: 0, scaleMax: 10 }],
    ])('refuses to change %s', async (_label, dto) => {
      await expect(service.updateQuestion('trainer-1', 'form-1', 'q-1', dto)).rejects.toThrow(
        ConflictException,
      );
    });

    it.each([
      ['isRequired', { isRequired: false }],
      ['orderIndex', { orderIndex: 2 }],
      ['isArchived', { isArchived: true }],
    ])('still allows %s to move', async (_label, dto) => {
      await expect(
        service.updateQuestion('trainer-1', 'form-1', 'q-1', dto),
      ).resolves.toBeDefined();
    });
  });

  describe('question shape follows the type', () => {
    it('stores no options on a TEXT question even when some are sent', async () => {
      await service.addQuestion('trainer-1', 'form-1', {
        prompt: 'كيف كان أسبوعك؟',
        type: 'TEXT',
        options: ['تمام', 'صعب'],
      });
      expect(repo.createQuestion).toHaveBeenCalledWith(
        'form-1',
        expect.objectContaining({ options: [], scaleMin: null, scaleMax: null }),
      );
    });

    it('clears stale options when a choice question becomes a SCALE', async () => {
      repo.findQuestion.mockResolvedValue(
        question({ type: 'SINGLE_CHOICE', options: ['أ', 'ب'], scaleMin: null, scaleMax: null }),
      );
      await service.updateQuestion('trainer-1', 'form-1', 'q-1', {
        type: 'SCALE',
        scaleMin: 1,
        scaleMax: 5,
      });
      expect(repo.updateQuestion).toHaveBeenCalledWith(
        'q-1',
        expect.objectContaining({ options: [], scaleMin: 1, scaleMax: 5 }),
      );
    });

    it('rejects a scale whose floor is not below its ceiling', async () => {
      await expect(
        service.addQuestion('trainer-1', 'form-1', {
          prompt: 'نومك؟',
          type: 'SCALE',
          scaleMin: 5,
          scaleMax: 5,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate options', async () => {
      await expect(
        service.addQuestion('trainer-1', 'form-1', {
          prompt: 'التزامك؟',
          type: 'SINGLE_CHOICE',
          options: ['تمام', ' تمام '],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('the question budget', () => {
    it(`refuses a ${CHECKIN_MAX_QUESTIONS + 1}th live question`, async () => {
      repo.countLiveQuestions.mockResolvedValue(CHECKIN_MAX_QUESTIONS);
      await expect(
        service.addQuestion('trainer-1', 'form-1', { prompt: 'سؤال', type: 'TEXT' }),
      ).rejects.toThrow(ConflictException);
    });

    it('counts archived questions as free, so one can be replaced', async () => {
      repo.countLiveQuestions.mockResolvedValue(CHECKIN_MAX_QUESTIONS - 1);
      await expect(
        service.addQuestion('trainer-1', 'form-1', { prompt: 'سؤال', type: 'TEXT' }),
      ).resolves.toBeDefined();
    });
  });

  describe('assigning a form', () => {
    it('refuses a form with nothing on it to answer', async () => {
      repo.findFormForTrainer.mockResolvedValue(form({ questions: [] }));
      await expect(
        service.assign('trainer-1', 'client-1', { formId: 'form-1', dueDayOfWeek: 7 }),
      ).rejects.toThrow(ConflictException);
    });

    it('refuses a form whose only questions are archived', async () => {
      repo.findFormForTrainer.mockResolvedValue(
        form({ questions: [question({ isArchived: true })] }),
      );
      await expect(
        service.assign('trainer-1', 'client-1', { formId: 'form-1', dueDayOfWeek: 7 }),
      ).rejects.toThrow(ConflictException);
    });

    it('refuses a retired form', async () => {
      repo.findFormForTrainer.mockResolvedValue(form({ isArchived: true }));
      await expect(
        service.assign('trainer-1', 'client-1', { formId: 'form-1', dueDayOfWeek: 7 }),
      ).rejects.toThrow(ConflictException);
    });

    it('refuses to assign another trainer’s form', async () => {
      repo.findFormForTrainer.mockResolvedValue(null);
      await expect(
        service.assign('trainer-2', 'client-1', { formId: 'form-1', dueDayOfWeek: 7 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('moves the day rather than filing a second check-in', async () => {
      await service.assign('trainer-1', 'client-1', { formId: 'form-1', dueDayOfWeek: 6 });
      expect(repo.upsertAssignment).toHaveBeenCalledWith('client-1', 'form-1', {
        dueDayOfWeek: 6,
        isActive: true,
      });
    });
  });

  describe('unassigning', () => {
    it('removes an assignment the client never answered', async () => {
      repo.countSubmissionsFor.mockResolvedValue(0);
      await expect(service.unassign('trainer-1', 'client-1', 'form-1')).resolves.toEqual({
        deactivated: false,
      });
      expect(repo.deleteAssignment).toHaveBeenCalledWith('client-1', 'form-1');
    });

    it('deactivates one they have answered, keeping those weeks explained', async () => {
      repo.countSubmissionsFor.mockResolvedValue(3);
      await expect(service.unassign('trainer-1', 'client-1', 'form-1')).resolves.toEqual({
        deactivated: true,
      });
      expect(repo.deleteAssignment).not.toHaveBeenCalled();
    });

    it('404s when the form was never assigned to them', async () => {
      repo.findAssignment.mockResolvedValue(null);
      await expect(service.unassign('trainer-1', 'client-1', 'form-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
