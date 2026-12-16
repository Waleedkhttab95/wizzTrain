import { Module } from '@nestjs/common';
import { CheckInsController } from './checkins.controller';
import { CheckInsRepository } from './checkins.repository';
import { CheckInsService } from './checkins.service';

@Module({
  controllers: [CheckInsController],
  providers: [CheckInsService, CheckInsRepository],
  // 4b assigns forms to clients and 4d reads them into the weekly summary.
  exports: [CheckInsService],
})
export class CheckInsModule {}
