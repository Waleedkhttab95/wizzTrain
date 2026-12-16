import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { SaveQuestionDto } from './save-question.dto';

/**
 * Editing a question.
 *
 * Everything is optional here, but the service decides what may actually
 * move: once a question has answers, only `isRequired`, `orderIndex` and
 * `isArchived` are still accepted and anything else is a 409.
 */
export class UpdateQuestionDto extends PartialType(SaveQuestionDto) {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ترتيب السؤال غير صالح' })
  @Min(0, { message: 'ترتيب السؤال غير صالح' })
  orderIndex?: number;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة الأرشفة غير صالحة' })
  isArchived?: boolean;
}
