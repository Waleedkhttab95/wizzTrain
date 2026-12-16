import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateTrainerSettingsDto {
  /** ISO day numbering: 1 = Monday … 7 = Sunday. */
  @Type(() => Number)
  @IsInt({ message: 'اختر يومًا من أيام الأسبوع' })
  @Min(1, { message: 'اختر يومًا من أيام الأسبوع' })
  @Max(7, { message: 'اختر يومًا من أيام الأسبوع' })
  weekStartDay!: number;
}
