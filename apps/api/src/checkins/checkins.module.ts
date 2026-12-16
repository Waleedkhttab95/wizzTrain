import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { TrainerSettingsModule } from '../trainer-settings/trainer-settings.module';
import { CheckInAssignmentsController } from './checkin-assignments.controller';
import { CheckInsClientController } from './checkins-client.controller';
import { CheckInsClientService } from './checkins-client.service';
import { CheckInsController } from './checkins.controller';
import { CheckInsRepository } from './checkins.repository';
import { CheckInsService } from './checkins.service';

@Module({
  // ClientsModule carries ClientAccessService — the one place that answers
  // whether this trainer may touch this client. TrainerSettingsModule carries
  // the week-start day a check-in period is measured against.
  imports: [ClientsModule, TrainerSettingsModule],
  controllers: [CheckInsController, CheckInAssignmentsController, CheckInsClientController],
  providers: [CheckInsService, CheckInsClientService, CheckInsRepository],
  // 4b assigns forms to clients and 4d reads them into the weekly summary.
  exports: [CheckInsService],
})
export class CheckInsModule {}
