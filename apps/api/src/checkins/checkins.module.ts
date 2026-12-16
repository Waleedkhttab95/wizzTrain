import { Module } from '@nestjs/common';
import { ClientsModule } from '../clients/clients.module';
import { CheckInAssignmentsController } from './checkin-assignments.controller';
import { CheckInsController } from './checkins.controller';
import { CheckInsRepository } from './checkins.repository';
import { CheckInsService } from './checkins.service';

@Module({
  // ClientsModule carries ClientAccessService — the one place that answers
  // whether this trainer may touch this client.
  imports: [ClientsModule],
  controllers: [CheckInsController, CheckInAssignmentsController],
  providers: [CheckInsService, CheckInsRepository],
  // 4b assigns forms to clients and 4d reads them into the weekly summary.
  exports: [CheckInsService],
})
export class CheckInsModule {}
