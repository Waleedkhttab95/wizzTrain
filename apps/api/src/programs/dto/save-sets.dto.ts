import { ApiProperty } from '@nestjs/swagger';
import { EXERCISE_MAX_SETS } from '@wizzapp/shared';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class ExerciseSetDto {
  @ApiProperty({ description: '1-based position of this set.', minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(EXERCISE_MAX_SETS)
  setNumber!: number;

  @ApiProperty({
    description: 'Weight used, in kg. Null for a bodyweight set.',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000)
  weightKg?: number | null;

  @ApiProperty({
    description: 'Reps performed in this set. Null when left blank.',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  reps?: number | null;
}

export class SaveSetsDto {
  @ApiProperty({
    type: [ExerciseSetDto],
    description:
      "Today's sets for this exercise, replacing whatever was recorded for today. A set with no weight and no reps is dropped rather than stored, so clearing a row is how a client says they did not do it. Sending an empty array clears the day.",
  })
  @IsArray()
  @ArrayMaxSize(EXERCISE_MAX_SETS)
  @ValidateNested({ each: true })
  @Type(() => ExerciseSetDto)
  sets!: ExerciseSetDto[];
}
