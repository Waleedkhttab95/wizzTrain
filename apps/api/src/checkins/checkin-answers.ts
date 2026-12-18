import { BadRequestException } from '@nestjs/common';
import { CHECKIN_TEXT_MAX, type CheckInAnswerInput, type QuestionType } from '@wizzapp/shared';

/** The part of a question this module needs to judge an answer. */
export interface AnswerableQuestion {
  id: string;
  prompt: string;
  type: QuestionType;
  isRequired: boolean;
  options: string[];
  scaleMin: number | null;
  scaleMax: number | null;
}

/** One answer, in the shape the three value columns take. */
export interface AnswerRow {
  questionId: string;
  textValue: string | null;
  numberValue: number | null;
  choiceValues: string[];
}

/**
 * Checks a submission against the form it claims to answer.
 *
 * Every rule here is also a database constraint or a UI affordance somewhere,
 * but this is the only place that sees the question and the answer together,
 * so it is the only place that can tell a 3 on a 1–5 scale from a 3 on a 1–10
 * one. Messages name the question, because a client looking at seven of them
 * cannot act on "a required answer is missing".
 */
export function validateAnswers(
  questions: AnswerableQuestion[],
  inputs: CheckInAnswerInput[],
): AnswerRow[] {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const seen = new Set<string>();
  const rows: AnswerRow[] = [];

  for (const input of inputs) {
    const question = byId.get(input.questionId);
    if (!question) {
      throw new BadRequestException('توجد إجابة على سؤال لا ينتمي إلى هذا النموذج');
    }
    if (seen.has(question.id)) {
      throw new BadRequestException(`توجد إجابتان على نفس السؤال: «${question.prompt}»`);
    }
    seen.add(question.id);

    const row = rowFor(question, input);
    if (row) rows.push(row);
  }

  for (const question of questions) {
    if (question.isRequired && !rows.some((row) => row.questionId === question.id)) {
      throw new BadRequestException(`«${question.prompt}» إجابته مطلوبة`);
    }
  }

  return rows;
}

/** Null when the answer is blank — an optional question simply goes unanswered. */
function rowFor(question: AnswerableQuestion, input: CheckInAnswerInput): AnswerRow | null {
  const blank: AnswerRow = {
    questionId: question.id,
    textValue: null,
    numberValue: null,
    choiceValues: [],
  };

  switch (question.type) {
    case 'TEXT': {
      const text = input.text?.trim() ?? '';
      if (!text) return null;
      if (text.length > CHECKIN_TEXT_MAX) {
        throw new BadRequestException(`إجابة «${question.prompt}» طويلة جدًا`);
      }
      return { ...blank, textValue: text };
    }

    case 'NUMBER': {
      if (input.number === undefined || input.number === null) return null;
      if (!Number.isFinite(input.number)) {
        throw new BadRequestException(`إجابة «${question.prompt}» يجب أن تكون رقمًا`);
      }
      return { ...blank, numberValue: input.number };
    }

    case 'SCALE': {
      if (input.number === undefined || input.number === null) return null;
      const { scaleMin, scaleMax } = question;
      if (!Number.isInteger(input.number) || scaleMin === null || scaleMax === null) {
        throw new BadRequestException(`إجابة «${question.prompt}» يجب أن تكون رقمًا صحيحًا`);
      }
      if (input.number < scaleMin || input.number > scaleMax) {
        throw new BadRequestException(
          `إجابة «${question.prompt}» يجب أن تكون بين ${scaleMin} و ${scaleMax}`,
        );
      }
      return { ...blank, numberValue: input.number };
    }

    case 'SINGLE_CHOICE':
    case 'MULTI_CHOICE': {
      const choices = (input.choices ?? []).map((choice) => choice.trim()).filter(Boolean);
      if (choices.length === 0) return null;

      if (question.type === 'SINGLE_CHOICE' && choices.length > 1) {
        throw new BadRequestException(`«${question.prompt}» تقبل خيارًا واحدًا`);
      }
      if (new Set(choices).size !== choices.length) {
        throw new BadRequestException(`يوجد خيار مكرر في «${question.prompt}»`);
      }
      // Membership is checked against the question's own options, so an answer
      // cannot invent a value the trainer never offered.
      const stray = choices.find((choice) => !question.options.includes(choice));
      if (stray !== undefined) {
        throw new BadRequestException(`«${stray}» ليس من خيارات «${question.prompt}»`);
      }
      return { ...blank, choiceValues: choices };
    }
  }
}
