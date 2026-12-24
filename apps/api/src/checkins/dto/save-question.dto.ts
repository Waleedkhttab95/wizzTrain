import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  CHECKIN_MAX_OPTIONS,
  CHECKIN_MIN_OPTIONS,
  CHECKIN_SCALE_LIMITS,
  CHOICE_QUESTION_TYPES,
  QUESTION_TYPES,
  type QuestionType,
} from '@wizzapp/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

const isChoice = (dto: SaveQuestionDto) => CHOICE_QUESTION_TYPES.includes(dto.type);
const isScale = (dto: SaveQuestionDto) => dto.type === 'SCALE';
const isNumber = (dto: SaveQuestionDto) => dto.type === 'NUMBER';

/**
 * Adding a question to a form.
 *
 * `options` and the scale bounds are validated against the question's own
 * `type`: a `SINGLE_CHOICE` without options, or a `SCALE` without bounds, is
 * unanswerable, and the editor should hear that here rather than let the
 * client app meet it later. The one cross-field rule — min below max — lives
 * in the service, where it can say so in a sentence.
 */
export class SaveQuestionDto {
  @IsString({ message: 'نص السؤال مطلوب' })
  @MinLength(2, { message: 'نص السؤال قصير جدًا' })
  @MaxLength(300, { message: 'نص السؤال طويل جدًا' })
  @Transform(trim)
  prompt!: string;

  @IsIn(QUESTION_TYPES, { message: 'نوع السؤال غير معروف' })
  type!: QuestionType;

  /** Defaults to required: a weekly check-in with every answer optional is a blank page. */
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة «إجباري» غير صالحة' })
  isRequired?: boolean;

  @ValidateIf(isChoice)
  @IsArray({ message: 'الخيارات مطلوبة لهذا النوع' })
  @ArrayMinSize(CHECKIN_MIN_OPTIONS, { message: 'أضف خيارين على الأقل' })
  @ArrayMaxSize(CHECKIN_MAX_OPTIONS, { message: 'الخيارات كثيرة — ثمانية كحد أقصى' })
  @IsString({ each: true })
  @MinLength(1, { each: true, message: 'لا تترك خيارًا فارغًا' })
  @MaxLength(80, { each: true, message: 'الخيار طويل جدًا' })
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((o: unknown) => (typeof o === 'string' ? o.trim() : o))
      : value,
  )
  options?: string[];

  @ValidateIf(isScale)
  @Type(() => Number)
  @IsInt({ message: 'أصغر قيمة في المقياس غير صالحة' })
  @Min(CHECKIN_SCALE_LIMITS.min, { message: `أصغر قيمة لا تقل عن ${CHECKIN_SCALE_LIMITS.min}` })
  @Max(CHECKIN_SCALE_LIMITS.max, { message: `أصغر قيمة لا تزيد عن ${CHECKIN_SCALE_LIMITS.max}` })
  scaleMin?: number;

  @ValidateIf(isScale)
  @Type(() => Number)
  @IsInt({ message: 'أكبر قيمة في المقياس غير صالحة' })
  @Min(CHECKIN_SCALE_LIMITS.min, { message: `أكبر قيمة لا تقل عن ${CHECKIN_SCALE_LIMITS.min}` })
  @Max(CHECKIN_SCALE_LIMITS.max, { message: `أكبر قيمة لا تزيد عن ${CHECKIN_SCALE_LIMITS.max}` })
  scaleMax?: number;

  /**
   * `NUMBER` only, and optional even then: what the figure is measured in.
   * A waist asked for in «سم» can be charted against last month's; a bare
   * «82» cannot, because nobody knows a month later what it was 82 of.
   */
  @ValidateIf((dto: SaveQuestionDto) => isNumber(dto) && dto.unit !== undefined)
  @IsString({ message: 'وحدة القياس غير صالحة' })
  @MaxLength(12, { message: 'وحدة القياس طويلة — «سم» أو «كجم» مثلًا' })
  @Transform(trim)
  unit?: string;
}
