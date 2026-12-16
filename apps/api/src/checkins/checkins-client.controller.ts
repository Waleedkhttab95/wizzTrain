import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser, ClientCheckInView, PendingCheckInView } from '@wizzapp/shared';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CheckInsClientService } from './checkins-client.service';
import { SubmitCheckInDto } from './dto/submit-checkin.dto';

/**
 * The client's own check-ins (v0.5 §F9, phase 4c).
 *
 * Client-only at the class level, and every route is scoped to the caller —
 * there is no client id in any path, so one client cannot read another's by
 * guessing. The week a submission lands in comes from the server's clock, not
 * the request.
 */
@ApiTags('checkins')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Roles(Role.Client)
@Controller('checkins')
export class CheckInsClientController {
  constructor(private readonly checkIns: CheckInsClientService) {}

  @ApiOperation({
    summary: 'What this client owes this week',
    description:
      'One entry per active assignment, with UPCOMING / DUE / OVERDUE and when it was answered, if it has been.',
  })
  @Get('pending')
  pending(@CurrentUser() user: AuthenticatedUser): Promise<PendingCheckInView[]> {
    return this.checkIns.pending(user.id);
  }

  @ApiOperation({
    summary: 'Open one check-in for answering',
    description: 'Carries this week’s answers when there are any, so re-opening it is an edit.',
  })
  @Get(':formId')
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('formId', ParseUUIDPipe) formId: string,
  ): Promise<ClientCheckInView> {
    return this.checkIns.getOne(user.id, formId);
  }

  @ApiOperation({
    summary: 'Answer this week’s check-in',
    description: 'Re-submitting replaces the week rather than filing a second one.',
  })
  @Post(':formId/submit')
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('formId', ParseUUIDPipe) formId: string,
    @Body() dto: SubmitCheckInDto,
  ): Promise<ClientCheckInView> {
    return this.checkIns.submit(user.id, formId, dto);
  }
}
