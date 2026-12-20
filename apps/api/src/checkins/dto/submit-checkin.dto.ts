import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { CHECKIN_MAX_QUESTIONS } from '@wizzapp/shared';

/**
 * One answer on the way in. The shape is checked here; whether it *fits its
 * question* — a 7 on a 1–5 scale, a choice the trainer never offered — is
 * decided in `validateAnswers`, which is the only place that sees both.
 */
export class CheckInAnswerDto {
  @IsUUID('4', { message: 'سؤال غير صالح' })
  questionId!: string;

  @IsOptional()
  @IsString({ message: 'الإجابة يجب أن تكون نصًا' })
  text?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'الإجابة يجب أن تكون رقمًا' })
  number?: number;

  @IsOptional()
  @IsArray({ message: 'الاختيارات غير صالحة' })
  @IsString({ each: true })
  choices?: string[];
}

export class SubmitCheckInDto {
  @IsArray({ message: 'الإجابات غير صالحة' })
  @ArrayMaxSize(CHECKIN_MAX_QUESTIONS, { message: 'إجابات أكثر من أسئلة النموذج' })
  @ValidateNested({ each: true })
  @Type(() => CheckInAnswerDto)
  answers!: CheckInAnswerDto[];
}
