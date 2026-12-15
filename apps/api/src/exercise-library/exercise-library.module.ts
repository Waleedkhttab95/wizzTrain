import { Module } from '@nestjs/common';
import { ExerciseLibraryController } from './exercise-library.controller';
import { ExerciseLibraryRepository } from './exercise-library.repository';
import { ExerciseLibraryService } from './exercise-library.service';

@Module({
  controllers: [ExerciseLibraryController],
  providers: [ExerciseLibraryService, ExerciseLibraryRepository],
  // ProgramsModule needs the service to auto-add exercises as they are typed.
  exports: [ExerciseLibraryService],
})
export class ExerciseLibraryModule {}
