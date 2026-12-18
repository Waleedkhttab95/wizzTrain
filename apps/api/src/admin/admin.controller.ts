import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type {
  AdminAuditEntry,
  AdminCoachDetail,
  AdminCoachRow,
  AdminOverview,
  AdminTraineeRow,
  AuthenticatedUser,
  CoachSetupLinkResponse,
} from '@wizzapp/shared';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import { AuditService } from './audit.service';
import { CreateCoachDto } from './dto/create-coach.dto';
import { ListAuditQueryDto, ListCoachesQueryDto, ListTraineesQueryDto } from './dto/list-query.dto';
import { ReassignTraineeDto } from './dto/reassign-trainee.dto';

/**
 * The platform console. **Admin-only, declared once at the class.**
 *
 * `@Roles` is read with `getAllAndOverride` across handler and class, so a
 * class-level declaration covers every route below it and no new handler can
 * be added to this file without it — which is the property worth having, since
 * a per-handler decorator is the kind of thing a seventh endpoint forgets.
 *
 * Nothing here is `@Public()`. In particular there is no route that creates an
 * admin: that is `prisma/create-admin.ts`, which needs a shell on the server.
 */
@Roles(Role.Admin)
@ApiTags('admin')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly audit: AuditService,
  ) {}

  @ApiOperation({
    summary: 'Platform-wide figures',
    description: 'Account counts, logging activity, check-in submission rate and weekly signups.',
  })
  @Get('overview')
  overview(): Promise<AdminOverview> {
    return this.admin.overview();
  }

  @ApiOperation({ summary: 'Every coach on the platform' })
  @Get('coaches')
  listCoaches(@Query() query: ListCoachesQueryDto): Promise<AdminCoachRow[]> {
    return this.admin.listCoaches(query.search, query.deactivated === 'true');
  }

  @ApiOperation({
    summary: 'Register a coach',
    description:
      'Creates the account with no password and returns a one-time link the coach sets their own with. The link is in this response and nowhere else.',
  })
  @Post('coaches')
  registerCoach(
    @CurrentUser() admin: AuthenticatedUser,
    @Body() dto: CreateCoachDto,
  ): Promise<CoachSetupLinkResponse> {
    return this.admin.registerCoach(admin, dto);
  }

  @ApiOperation({ summary: 'One coach, with their roster and their audit history' })
  @Get('coaches/:id')
  getCoach(@Param('id', ParseUUIDPipe) id: string): Promise<AdminCoachDetail> {
    return this.admin.getCoach(id);
  }

  @ApiOperation({
    summary: 'Issue a coach a password reset link',
    description:
      'Returns a fresh one-time link. The admin never sees or sets the password; the coach chooses it, and doing so ends every session opened under the old one.',
  })
  @HttpCode(HttpStatus.OK)
  @Post('coaches/:id/password-reset')
  resetCoachPassword(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CoachSetupLinkResponse> {
    return this.admin.issuePasswordReset(admin, id);
  }

  @ApiOperation({
    summary: 'Suspend a coach',
    description:
      'Stops them signing in and ends every live session. Their trainees, programmes and history are untouched.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('coaches/:id/deactivate')
  deactivateCoach(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.admin.setDeactivated(admin, id, true);
  }

  @ApiOperation({ summary: 'Reinstate a suspended coach' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('coaches/:id/deactivate')
  reactivateCoach(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.admin.setDeactivated(admin, id, false);
  }

  @ApiOperation({
    summary: 'Every trainee on the platform, with their coach',
    description: 'Narrow to one roster with `coachId`, or to the archived ones with `archived`.',
  })
  @Get('trainees')
  listTrainees(@Query() query: ListTraineesQueryDto): Promise<AdminTraineeRow[]> {
    return this.admin.listTrainees(
      query.search,
      query.coachId,
      query.archived === undefined ? undefined : query.archived === 'true',
    );
  }

  @ApiOperation({
    summary: 'Move a trainee to a different coach',
    description:
      'Their whole history follows them — nothing in it is keyed on the coach. The programme they are mid-way through is left as it is for the new coach to adjust.',
  })
  @HttpCode(HttpStatus.OK)
  @Post('trainees/:id/coach')
  reassignTrainee(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReassignTraineeDto,
  ): Promise<AdminTraineeRow> {
    return this.admin.reassignTrainee(admin, id, dto);
  }

  @ApiOperation({
    summary: 'What admins have done',
    description: 'Newest first. Filter by action, or by the account acted on.',
  })
  @Get('audit-log')
  auditLog(@Query() query: ListAuditQueryDto): Promise<AdminAuditEntry[]> {
    return this.audit.list({ action: query.action, targetId: query.targetId });
  }
}
