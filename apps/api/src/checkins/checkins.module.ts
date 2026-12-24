import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { TrainerSettingsModule } from '../trainer-settings/trainer-settings.module';
import { CheckInAssignmentsController } from './checkin-assignments.controller';
import { ClientCheckInsController } from './client-checkins.controller';
import { CheckInsClientController } from './checkins-client.controller';
import { CheckInsClientService } from './checkins-client.service';
import { CheckInsController } from './checkins.controller';
import { CheckInsWeeklyService } from './checkins-weekly.service';
import { CheckInsRepository } from './checkins.repository';
import { CheckInsService } from './checkins.service';

@Module({
  // ClientsModule carries ClientAccessService — the one place that answers
  // whether this trainer may touch this client. TrainerSettingsModule carries
  // the week-start day a check-in period is measured against.
  imports: [ClientsModule, TrainerSettingsModule],
  controllers: [
    CheckInsController,
    CheckInAssignmentsController,
    ClientCheckInsController,
    CheckInsClientController,
  ],
  providers: [CheckInsService, CheckInsClientService, CheckInsWeeklyService, CheckInsRepository],
  // The weekly summary reads check-ins into the trainer's screen (4d).
  exports: [CheckInsService, CheckInsWeeklyService],
})
export class CheckInsModule {}
