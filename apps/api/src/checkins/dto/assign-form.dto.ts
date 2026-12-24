import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  CHECKIN_CADENCES,
  CHECKIN_INTERVAL_LIMITS,
  CHECKIN_MAX_DAY_OF_MONTH,
  type CheckInCadence,
} from '@wizzapp/shared';

/**
 * Assigning a form to a trainee, with the cadence it comes round on.
 *
 * Each cadence's own fields are required **only** for that cadence — the
 * `ValidateIf` guards are what make this one DTO stand in for four. Sending
 * `dueDayOfWeek` alongside a MONTHLY cadence is not an error; it is simply
 * not read, which matches the row the service writes.
 */
export class AssignFormDto {
  @IsUUID('4', { message: 'النموذج غير صالح' })
  formId!: string;

  @IsIn(CHECKIN_CADENCES, { message: 'اختر تكرارًا صالحًا للمتابعة' })
  cadence!: CheckInCadence;

  /** `WEEKLY` only. ISO day: 1 = Monday … 7 = Sunday. */
  @ValidateIf((dto: AssignFormDto) => dto.cadence === 'WEEKLY')
  @Type(() => Number)
  @IsInt({ message: 'اختر يومًا من أيام الأسبوع' })
  @Min(1, { message: 'اختر يومًا من أيام الأسبوع' })
  @Max(7, { message: 'اختر يومًا من أيام الأسبوع' })
  dueDayOfWeek?: number;

  /** `EVERY_N_DAYS` only: the length of the cycle in days. */
  @ValidateIf((dto: AssignFormDto) => dto.cadence === 'EVERY_N_DAYS')
  @Type(() => Number)
  @IsInt({ message: 'حدد عدد الأيام بين كل متابعة وأخرى' })
  @Min(CHECKIN_INTERVAL_LIMITS.min, {
    message: `أقل مدة بين متابعتين ${CHECKIN_INTERVAL_LIMITS.min} يومان`,
  })
  @Max(CHECKIN_INTERVAL_LIMITS.max, {
    message: `أطول مدة بين متابعتين ${CHECKIN_INTERVAL_LIMITS.max} يومًا`,
  })
  intervalDays?: number;

  /**
   * `EVERY_N_DAYS` only: the day the cycle counts from. Optional — the
   * service defaults it to today, which is what a trainer setting up a
   * fortnightly check-in means by "starting now".
   */
  @ValidateIf(
    (dto: AssignFormDto) => dto.cadence === 'EVERY_N_DAYS' && dto.anchorDate !== undefined,
  )
  @IsISO8601({ strict: true }, { message: 'تاريخ البداية غير صالح' })
  anchorDate?: string;

  /** `MONTHLY` only: the day of the month, 1–28. */
  @ValidateIf((dto: AssignFormDto) => dto.cadence === 'MONTHLY')
  @Type(() => Number)
  @IsInt({ message: 'اختر يومًا من أيام الشهر' })
  @Min(1, { message: 'اختر يومًا من أيام الشهر' })
  @Max(CHECKIN_MAX_DAY_OF_MONTH, {
    message: `اختر يومًا بين 1 و${CHECKIN_MAX_DAY_OF_MONTH} ليتكرر في كل شهر`,
  })
  dueDayOfMonth?: number;

  /** Clearing this stops the check-in without losing what was already answered. */
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة غير صالحة' })
  isActive?: boolean;
}
