import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConflictResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@wizzapp/shared';
import type { AuthenticatedUser, ExerciseLibraryItemView } from '@wizzapp/shared';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiErrorDto } from '../common/dto/api-error.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { SaveLibraryItemDto } from './dto/save-library-item.dto';
import { SearchLibraryDto } from './dto/search-library.dto';
import { UpdateLibraryItemDto } from './dto/update-library-item.dto';
import { ExerciseLibraryService } from './exercise-library.service';

/**
 * The trainer's own exercise catalogue (v0.5 §F11). Private to each trainer
 * and never exposed to a client — it describes how the trainer works, not what
 * anyone has been asked to do.
 */
@ApiTags('exercise-library')
@ApiBearerAuth('bearer')
@ApiStandardErrors()
@Roles(Role.Trainer)
@Controller('exercise-library')
export class ExerciseLibraryController {
  constructor(private readonly library: ExerciseLibraryService) {}

  @ApiOperation({
    summary: 'Search the trainer’s exercise library',
    description:
      'Returns at most 20 rows, most-used first. `q` is matched against the normalised name, so Arabic diacritics and alef variants do not affect it.',
  })
  @Get()
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: SearchLibraryDto,
  ): Promise<ExerciseLibraryItemView[]> {
    return this.library.search(user.id, query);
  }

  @ApiOperation({ summary: 'Add an exercise to the library' })
  @ApiConflictResponse({ description: 'The trainer already has this exercise', type: ApiErrorDto })
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SaveLibraryItemDto,
  ): Promise<ExerciseLibraryItemView> {
    return this.library.create(user.id, dto);
  }

  @ApiOperation({
    summary: 'Edit a library entry',
    description:
      'Affects the library only. Exercises already written into programmes keep the name, sets and video they were saved with.',
  })
  @ApiConflictResponse({
    description: 'Renaming would collide with another entry',
    type: ApiErrorDto,
  })
  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLibraryItemDto,
  ): Promise<ExerciseLibraryItemView> {
    return this.library.update(user.id, id, dto);
  }

  @ApiOperation({
    summary: 'Remove a library entry',
    description:
      'Always allowed. Exercises that referenced it keep everything except the back-reference, so no client’s plan changes.',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.library.remove(user.id, id);
  }
}
