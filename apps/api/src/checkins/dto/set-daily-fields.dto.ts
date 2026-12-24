import { ArrayMaxSize, IsArray, IsIn, IsString } from 'class-validator';
import { DAILY_FIELD_KEYS, type DailyFieldKey } from '@wizzapp/shared';

/**
 * Which built-in daily questions one trainee is asked.
 *
 * An empty list is valid and means none of them — a trainee may be asked
 * only the trainer's own daily questions. What is *not* valid is a key that
 * is not one of the ten: each maps to a column on `DailyLog`, so an invented
 * key would be written and never read.
 */
export class SetDailyFieldsDto {
  @IsArray({ message: 'قائمة الحقول غير صالحة' })
  @ArrayMaxSize(DAILY_FIELD_KEYS.length, { message: 'قائمة الحقول غير صالحة' })
  @IsString({ each: true })
  @IsIn(DAILY_FIELD_KEYS, { each: true, message: 'أحد الحقول غير معروف' })
  fields!: DailyFieldKey[];
}
