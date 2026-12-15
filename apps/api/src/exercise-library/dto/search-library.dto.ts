import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { MUSCLE_GROUPS, type MuscleGroup } from '@wizzapp/shared';

/** Query string for `GET /exercise-library`. Both filters are optional. */
export class SearchLibraryDto {
  /**
   * What the trainer has typed so far. Matched against the normalised name, so
   * the hamza and the diacritics they did or did not type make no difference.
   */
  @IsOptional()
  @IsString()
  @MaxLength(160, { message: 'نص البحث طويل جدًا' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;

  @IsOptional()
  @IsIn(MUSCLE_GROUPS, { message: 'المجموعة العضلية غير معروفة' })
  muscleGroup?: MuscleGroup;
}
