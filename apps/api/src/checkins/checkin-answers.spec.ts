import { BadRequestException } from '@nestjs/common';
import { validateAnswers, type AnswerableQuestion } from './checkin-answers';

const q = (over: Partial<AnswerableQuestion> = {}): AnswerableQuestion => ({
  id: 'q-text',
  prompt: 'كيف كان أسبوعك؟',
  type: 'TEXT',
  isRequired: false,
  options: [],
  scaleMin: null,
  scaleMax: null,
  ...over,
});

const scale = q({ id: 'q-scale', prompt: 'نومك؟', type: 'SCALE', scaleMin: 1, scaleMax: 5 });
const single = q({
  id: 'q-one',
  prompt: 'التزامك؟',
  type: 'SINGLE_CHOICE',
  options: ['تمام', 'متوسط', 'ضعيف'],
});
const multi = q({
  id: 'q-many',
  prompt: 'ما الذي كان صعبًا عليك؟',
  type: 'MULTI_CHOICE',
  options: ['النوم', 'الأكل', 'الوقت'],
});

describe('validateAnswers', () => {
  it('keeps each answer in the column its type implies', () => {
    const rows = validateAnswers(
      [q(), scale, single],
      [
        { questionId: 'q-text', text: '  أسبوع جيد  ' },
        { questionId: 'q-scale', number: 4 },
        { questionId: 'q-one', choices: ['تمام'] },
      ],
    );

    expect(rows).toEqual([
      { questionId: 'q-text', textValue: 'أسبوع جيد', numberValue: null, choiceValues: [] },
      { questionId: 'q-scale', textValue: null, numberValue: 4, choiceValues: [] },
      { questionId: 'q-one', textValue: null, numberValue: null, choiceValues: ['تمام'] },
    ]);
  });

  describe('a scale', () => {
    it('reads a figure against its own bounds, not a fixed range', () => {
      expect(() => validateAnswers([scale], [{ questionId: 'q-scale', number: 7 }])).toThrow(
        BadRequestException,
      );
      expect(validateAnswers([scale], [{ questionId: 'q-scale', number: 5 }])).toHaveLength(1);
    });

    it('refuses a fraction', () => {
      expect(() => validateAnswers([scale], [{ questionId: 'q-scale', number: 3.5 }])).toThrow(
        BadRequestException,
      );
    });
  });

  describe('choices', () => {
    it('refuses a value the trainer never offered', () => {
      expect(() =>
        validateAnswers([single], [{ questionId: 'q-one', choices: ['ممتاز'] }]),
      ).toThrow(BadRequestException);
    });

    it('holds a single-choice question to one answer', () => {
      expect(() =>
        validateAnswers([single], [{ questionId: 'q-one', choices: ['تمام', 'متوسط'] }]),
      ).toThrow(BadRequestException);
    });

    it('takes several on a multi-choice question', () => {
      const rows = validateAnswers(
        [multi],
        [{ questionId: 'q-many', choices: ['النوم', 'الوقت'] }],
      );
      expect(rows[0].choiceValues).toEqual(['النوم', 'الوقت']);
    });

    it('refuses the same choice twice', () => {
      expect(() =>
        validateAnswers([multi], [{ questionId: 'q-many', choices: ['النوم', 'النوم'] }]),
      ).toThrow(BadRequestException);
    });
  });

  describe('what counts as unanswered', () => {
    it('drops a blank answer rather than storing an empty one', () => {
      expect(validateAnswers([q()], [{ questionId: 'q-text', text: '   ' }])).toEqual([]);
    });

    it('refuses to let a required question go blank', () => {
      expect(() =>
        validateAnswers([q({ isRequired: true })], [{ questionId: 'q-text', text: '' }]),
      ).toThrow(BadRequestException);
    });

    it('refuses a required question left out entirely', () => {
      expect(() => validateAnswers([q({ isRequired: true })], [])).toThrow(BadRequestException);
    });

    it('lets an optional question be left out', () => {
      expect(validateAnswers([q()], [])).toEqual([]);
    });
  });

  describe('answers that do not belong', () => {
    it('refuses one aimed at another form’s question', () => {
      expect(() => validateAnswers([q()], [{ questionId: 'q-elsewhere', text: 'x' }])).toThrow(
        BadRequestException,
      );
    });

    it('refuses the same question answered twice', () => {
      expect(() =>
        validateAnswers(
          [q()],
          [
            { questionId: 'q-text', text: 'أول' },
            { questionId: 'q-text', text: 'ثاني' },
          ],
        ),
      ).toThrow(BadRequestException);
    });
  });

  it('names the question it is complaining about', () => {
    expect(() => validateAnswers([scale], [{ questionId: 'q-scale', number: 9 }])).toThrow(/نومك؟/);
  });
});
