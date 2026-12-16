import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class AssignFormDto {
  @IsUUID('4', { message: 'النموذج غير صالح' })
  formId!: string;

  /** ISO day: 1 = Monday … 7 = Sunday. The day the trainer expects the answers. */
  @Type(() => Number)
  @IsInt({ message: 'اختر يومًا من أيام الأسبوع' })
  @Min(1, { message: 'اختر يومًا من أيام الأسبوع' })
  @Max(7, { message: 'اختر يومًا من أيام الأسبوع' })
  dueDayOfWeek!: number;

  /** Clearing this stops the check-in without losing what was already answered. */
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة غير صالحة' })
  isActive?: boolean;
}
