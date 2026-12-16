import { OmitType } from '@nestjs/mapped-types';
import { CreateExerciseLogDto } from './create-exercise-log.dto';

/**
 * Correcting what was recorded. An absent field is left alone and an explicit
 * null clears it. When it was done is not up for correction here.
 */
export class UpdateExerciseLogDto extends OmitType(CreateExerciseLogDto, ['completedAt']) {}
