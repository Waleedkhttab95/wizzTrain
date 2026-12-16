import { Module } from '@nestjs/common';
import { TrainerSettingsController } from './trainer-settings.controller';
import { TrainerSettingsService } from './trainer-settings.service';

@Module({
  controllers: [TrainerSettingsController],
  providers: [TrainerSettingsService],
  // The summary slices weeks the trainer's way; check-ins will file periods the same way.
  exports: [TrainerSettingsService],
})
export class TrainerSettingsModule {}
