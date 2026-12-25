import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser, ClientCheckInHistoryView, DailyFieldKey } from '@wizzapp/shared';
import { ClientAccessService } from '../clients/client-access.service';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CheckInsService } from './checkins.service';
import { SetDailyFieldsDto } from './dto/set-daily-fields.dto';

/**
 * The two things a trainer tunes **per trainee** rather than per form: which
 * of the built-in daily questions this one is asked, and reading back
 * everything their check-ins have produced.
 *
 * Separate from `CheckInAssignmentsController` because neither is an
 * assignment. The daily fields belong to the trainee, not to any form, and
 * the history is a read across every form at once.
 */
@ApiTags('checkins')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Roles(Role.Trainer)
@Controller('clients/:clientId')
export class ClientCheckInsController {
  constructor(
    private readonly checkIns: CheckInsService,
    private readonly access: ClientAccessService,
  ) {}

  @ApiOperation({
    summary: 'What this trainee has answered so far, per check-in',
    description:
      'Grouped by form rather than interleaved by date: a daily question and a fortnightly set of measurements are two histories, and one list sorted by date would make neither readable. Numeric questions also arrive as a series, oldest first, ready to plot.',
  })
  @Get('checkin-history')
  async history(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<ClientCheckInHistoryView[]> {
    await this.access.assertCanAccess(user, clientId);
    return this.checkIns.history(clientId);
  }

  @ApiOperation({ summary: 'Which built-in daily questions this trainee is asked' })
  @Get('daily-fields')
  async dailyFields(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
  ): Promise<{ fields: DailyFieldKey[] }> {
    await this.access.assertCanAccess(user, clientId);
    return { fields: await this.checkIns.dailyFields(clientId) };
  }

  @ApiOperation({
    summary: 'Choose which built-in daily questions this trainee is asked',
    description:
      'An empty list is valid and means none of them: a trainee may be asked only the questions their trainer wrote, on a daily check-in form.',
  })
  @Put('daily-fields')
  async setDailyFields(
    @CurrentUser() user: AuthenticatedUser,
    @Param('clientId', ParseUUIDPipe) clientId: string,
    @Body() dto: SetDailyFieldsDto,
  ): Promise<{ fields: DailyFieldKey[] }> {
    await this.access.assertCanAccess(user, clientId);
    return { fields: await this.checkIns.setDailyFields(clientId, dto.fields) };
  }
}
