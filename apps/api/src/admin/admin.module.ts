import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminController } from './admin.controller';
import { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';
import { AuditService } from './audit.service';

/**
 * Nothing leaves this module. The cross-coach reads inside it have no business
 * being reachable from a feature module, and the audit log has no business
 * being written by anything but an admin action — so there are no exports, and
 * adding one should take an argument.
 */
@Module({
  imports: [AuthModule], // for InviteService, which mints the coach setup links
  controllers: [AdminController],
  providers: [AdminService, AdminRepository, AuditService],
})
export class AdminModule {}
