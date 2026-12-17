import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { DailyLogsModule } from '../daily-logs/daily-logs.module';
import { ExerciseLibraryModule } from '../exercise-library/exercise-library.module';
import { TemplatesModule } from '../templates/templates.module';
import {
  ClientProgramsController,
  ExercisesController,
  ProgramsController,
  WorkoutDaysController,
} from './programs.controller';
import { ProgramsRepository } from './programs.repository';
import { ProgramsService } from './programs.service';
import { VideoStorageService } from './video-storage.service';

@Module({
  // ClientAccessService, applying templates, and the F11 library the builder
  // writes to as the trainer types.
  // DailyLogsModule: ending a workout writes to the client's daily log, which
  // is where one workout per date already lives.
  imports: [ClientsModule, TemplatesModule, ExerciseLibraryModule, DailyLogsModule],
  controllers: [
    ClientProgramsController,
    ProgramsController,
    WorkoutDaysController,
    ExercisesController,
  ],
  providers: [ProgramsService, ProgramsRepository, VideoStorageService],
  // ClientsModule renders the active program on a client's profile, so it
  // needs the same URL resolution for uploaded videos.
  exports: [ProgramsRepository, VideoStorageService],
})
export class ProgramsModule {}
