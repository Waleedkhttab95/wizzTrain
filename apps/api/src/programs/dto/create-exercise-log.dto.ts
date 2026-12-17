import { EXERCISE_MAX_SETS } from '@wizzapp/shared';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNumber, IsOptional, Max, Min } from 'class-validator';

export class CreateExerciseLogDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'الوزن يجب أن يكون رقمًا' })
  @Min(0, { message: 'الوزن لا يمكن أن يكون سالبًا' })
  @Max(1000, { message: 'الوزن غير منطقي' })
  actualWeightKg?: number;

  /** Reps performed in this one set (spec §F5). */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'التكرارات يجب أن تكون رقمًا صحيحًا' })
  @Min(0, { message: 'التكرارات لا يمكن أن تكون سالبة' })
  @Max(1000, { message: 'التكرارات غير منطقية' })
  actualReps?: number;

  /** Which set this is. Defaults to the first. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(EXERCISE_MAX_SETS)
  setNumber?: number;

  /** Defaults to now; lets a client backfill a session they forgot to log. */
  @IsOptional()
  @IsDateString({}, { message: 'تاريخ التنفيذ غير صالح' })
  completedAt?: string;
}
