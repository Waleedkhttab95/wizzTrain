import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { MUSCLE_GROUPS, type MuscleGroup } from '@wizzapp/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/**
 * Creating a library entry by hand. The same shape is reused for editing via
 * `UpdateLibraryItemDto`, which makes every field optional.
 */
export class SaveLibraryItemDto {
  @IsString({ message: 'اسم التمرين مطلوب' })
  @MinLength(2, { message: 'اسم التمرين قصير جدًا' })
  @MaxLength(160, { message: 'اسم التمرين طويل جدًا' })
  @Transform(trim)
  name!: string;

  /** Defaults to `OTHER` — saving an exercise should never block on a category. */
  @IsOptional()
  @IsIn(MUSCLE_GROUPS, { message: 'المجموعة العضلية غير معروفة' })
  muscleGroup?: MuscleGroup;

  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'اسم الأداة طويل جدًا' })
  @Transform(trim)
  equipment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048, { message: 'الرابط طويل جدًا' })
  @Transform(trim)
  // An empty string is how the trainer clears the link, so it skips the URL
  // check — everything else must be a real http(s) address.
  @ValidateIf((_, value) => value !== '')
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { message: 'رابط الفيديو غير صالح — يجب أن يبدأ بـ http أو https' },
  )
  videoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'الملاحظات طويلة جدًا' })
  @Transform(trim)
  notes?: string;
}
