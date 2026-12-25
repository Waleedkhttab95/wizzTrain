import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConflictResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser, CheckInFormView, CheckInQuestionView } from '@wizzapp/shared';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiErrorDto } from '../common/dto/api-error.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CheckInsService } from './checkins.service';
import { ListFormsDto } from './dto/list-forms.dto';
import { DuplicateFormDto } from './dto/duplicate-form.dto';
import { SaveFormDto } from './dto/save-form.dto';
import { SaveQuestionDto } from './dto/save-question.dto';
import { UpdateFormDto } from './dto/update-form.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

/**
 * The trainer's check-in forms (v0.5 §F9). Forms are the trainer's own: a
 * client never reads this controller, only the questions they were assigned.
 */
@ApiTags('checkins')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Roles(Role.Trainer)
@Controller('checkin-forms')
export class CheckInsController {
  constructor(private readonly checkIns: CheckInsService) {}

  @ApiOperation({
    summary: 'List the trainer’s check-in forms',
    description:
      'Templates only by default. Pass `forClientId` to also get the forms belonging to that one trainee — which is what the picker on their profile needs, and nobody else’s one-offs.',
  })
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListFormsDto,
  ): Promise<CheckInFormView[]> {
    return this.checkIns.list(user.id, query.includeArchived ?? false, query.forClientId);
  }

  @ApiOperation({ summary: 'Read one form with its questions' })
  @Get(':id')
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CheckInFormView> {
    return this.checkIns.getOne(user.id, id);
  }

  @ApiOperation({ summary: 'Create a check-in form' })
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SaveFormDto,
  ): Promise<CheckInFormView> {
    return this.checkIns.create(user.id, dto);
  }

  @ApiOperation({
    summary: 'Copy a form, optionally onto one trainee',
    description:
      'How a check-in is customized for one trainee: the trainer starts from a template they trust and gets a form only that trainee uses. Nothing links the copy back, so the template may be edited or retired without touching it.',
  })
  @ApiConflictResponse({ description: 'The form has no questions to copy', type: ApiErrorDto })
  @Post(':id/duplicate')
  duplicate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DuplicateFormDto,
  ): Promise<CheckInFormView> {
    return this.checkIns.duplicate(user.id, id, dto);
  }

  @ApiOperation({
    summary: 'Edit or archive a form',
    description:
      'Archiving retires the form without touching the weeks already answered against it.',
  })
  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFormDto,
  ): Promise<CheckInFormView> {
    return this.checkIns.update(user.id, id, dto);
  }

  @ApiOperation({
    summary: 'Delete a form',
    description:
      'Deletes it outright when nobody has answered it, and archives it when somebody has. The response says which happened.',
  })
  @Delete(':id')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ archived: boolean }> {
    return this.checkIns.remove(user.id, id);
  }

  /* ------------------------------------------------------------ questions */

  @ApiOperation({ summary: 'Add a question to a form' })
  @ApiConflictResponse({ description: 'The form is already at its limit', type: ApiErrorDto })
  @Post(':id/questions')
  addQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveQuestionDto,
  ): Promise<CheckInQuestionView> {
    return this.checkIns.addQuestion(user.id, id, dto);
  }

  @ApiOperation({
    summary: 'Edit a question',
    description:
      'Once a question has answers only isRequired, orderIndex and isArchived may change; anything else is a 409.',
  })
  @ApiConflictResponse({ description: 'The question already has answers', type: ApiErrorDto })
  @Patch(':id/questions/:questionId')
  updateQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: UpdateQuestionDto,
  ): Promise<CheckInQuestionView> {
    return this.checkIns.updateQuestion(user.id, id, questionId, dto);
  }

  @ApiOperation({
    summary: 'Delete a question',
    description: 'Archives it instead when it already has answers. The response says which.',
  })
  @Delete(':id/questions/:questionId')
  removeQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
  ): Promise<{ archived: boolean }> {
    return this.checkIns.removeQuestion(user.id, id, questionId);
  }
}
