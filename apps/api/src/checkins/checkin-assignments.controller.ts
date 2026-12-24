import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiConflictResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser, CheckInAssignmentView } from '@wizzapp/shared';
import { ClientAccessService } from '../clients/client-access.service';
import { ClockService } from '../common/clock/clock.service';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiErrorDto } from '../common/dto/api-error.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CheckInsService } from './checkins.service';
import { AssignFormDto } from './dto/assign-form.dto';

/**
 * Which check-in forms a client is expected to fill in (v0.5 §F9, phase 4b).
 *
 * Trainer-only: the client learns what they owe from `/checkins/pending`,
 * which is phase 4c. Both the client and the form are checked for ownership —
 * a trainer may not assign their form to somebody else's client, nor
 * somebody else's form to their own.
 */
@ApiTags('checkins')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Roles(Role.Trainer)
@Controller('clients/:clientId/checkin-assignments')
export class CheckInAssignmentsController {
  constructor(
    private readonly checkIns: CheckInsService,
    private readonly access: ClientAccessService,
    private readonly clock: ClockService,
  ) {}

  @ApiOperation({ summary: 'What this client is asked, and when' })
  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<CheckInAssignmentView[]> {
    await this.access.assertCanAccess(user, clientId);
    return this.checkIns.listAssignments(clientId);
  }

  @ApiOperation({
    summary: 'Assign a form to this client, or move its day',
    description:
      'Idempotent by client and form: assigning the same form twice moves the day rather than filing a second check-in.',
  })
  @ApiConflictResponse({
    description: 'The form is archived or has no questions',
    type: ApiErrorDto,
  })
  @Put()
  async assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
    @Body() dto: AssignFormDto,
  ): Promise<CheckInAssignmentView> {
    await this.access.assertCanAccess(user, clientId);
    return this.checkIns.assign(user.id, clientId, dto, this.clock.today());
  }

  @ApiOperation({
    summary: 'Stop asking this client this form',
    description:
      'Deactivates it when they have already answered it at least once, so those weeks keep their context; removes it outright when they never did.',
  })
  @Delete(':formId')
  async unassign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
    @Param('formId', ParseUUIDPipe) formId: string,
  ): Promise<{ deactivated: boolean }> {
    await this.access.assertCanAccess(user, clientId);
    return this.checkIns.unassign(user.id, clientId, formId);
  }
}
