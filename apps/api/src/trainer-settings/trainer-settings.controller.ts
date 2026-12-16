import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser, TrainerSettingsView } from '@wizzapp/shared';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UpdateTrainerSettingsDto } from './dto/update-settings.dto';
import { TrainerSettingsService } from './trainer-settings.service';

/**
 * Settings that belong to the trainer rather than to any one client.
 *
 * `weekStartDay` is the only one so far, and it is here rather than in a
 * constant because the trainer is the one who knows when their weekly review
 * happens.
 */
@ApiTags('trainer-settings')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Roles(Role.Trainer)
@Controller('trainer/settings')
export class TrainerSettingsController {
  constructor(private readonly settings: TrainerSettingsService) {}

  @ApiOperation({ summary: 'Read the trainer’s settings' })
  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<TrainerSettingsView> {
    return this.settings.get(user.id);
  }

  @ApiOperation({
    summary: 'Change the trainer’s settings',
    description:
      'Moving the week start re-slices the weekly summary from now on. Check-in submissions keep the period they were filed under.',
  })
  @Patch()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateTrainerSettingsDto,
  ): Promise<TrainerSettingsView> {
    return this.settings.update(user.id, dto);
  }
}
