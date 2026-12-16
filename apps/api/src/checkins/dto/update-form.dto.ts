import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';
import { SaveFormDto } from './save-form.dto';

/**
 * Editing a form. `isArchived` is here rather than on a route of its own
 * because retiring a form is an edit like any other — and the only way to
 * remove one that already has submissions.
 */
export class UpdateFormDto extends PartialType(SaveFormDto) {
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة الأرشفة غير صالحة' })
  isArchived?: boolean;
}
