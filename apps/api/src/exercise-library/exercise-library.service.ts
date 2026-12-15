import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  EXERCISE_LIBRARY_SEARCH_LIMIT,
  exerciseNameKey,
  type ExerciseLibraryItemView,
} from '@wizzapp/shared';
import { SaveLibraryItemDto } from './dto/save-library-item.dto';
import { SearchLibraryDto } from './dto/search-library.dto';
import { UpdateLibraryItemDto } from './dto/update-library-item.dto';
import { toLibraryItemView } from './exercise-library.mapper';
import { ExerciseLibraryRepository } from './exercise-library.repository';
import type { LibraryItemRow } from './exercise-library.select';

@Injectable()
export class ExerciseLibraryService {
  constructor(private readonly library: ExerciseLibraryRepository) {}

  async search(trainerId: string, query: SearchLibraryDto): Promise<ExerciseLibraryItemView[]> {
    const nameKey = query.q ? exerciseNameKey(query.q) : undefined;
    const rows = await this.library.search(trainerId, {
      // A query that normalises to nothing (spaces, lone diacritics) is the
      // same as no query at all, not a search for the empty string.
      nameKey: nameKey || undefined,
      muscleGroup: query.muscleGroup,
      take: EXERCISE_LIBRARY_SEARCH_LIMIT,
    });
    return rows.map(toLibraryItemView);
  }

  async create(trainerId: string, dto: SaveLibraryItemDto): Promise<ExerciseLibraryItemView> {
    const nameKey = this.keyOrThrow(dto.name);

    const existing = await this.library.findByKey(trainerId, nameKey);
    if (existing) {
      throw new ConflictException(`«${existing.name}» موجود في مكتبتك بالفعل`);
    }

    const row = await this.library.create(trainerId, {
      name: dto.name,
      nameKey,
      muscleGroup: dto.muscleGroup ?? 'OTHER',
      equipment: dto.equipment || null,
      videoUrl: dto.videoUrl || null,
      notes: dto.notes || null,
    });
    return toLibraryItemView(row);
  }

  async update(
    trainerId: string,
    id: string,
    dto: UpdateLibraryItemDto,
  ): Promise<ExerciseLibraryItemView> {
    await this.getOwnedOrThrow(trainerId, id);

    // Renaming has to move `nameKey` with it, or the entry stops matching the
    // name it now displays and a second copy appears on the next save.
    let nameKey: string | undefined;
    if (dto.name !== undefined) {
      nameKey = this.keyOrThrow(dto.name);
      const clash = await this.library.findByKey(trainerId, nameKey);
      if (clash && clash.id !== id) {
        throw new ConflictException(`«${clash.name}» موجود في مكتبتك بالفعل`);
      }
    }

    const row = await this.library.update(id, {
      ...(dto.name !== undefined && { name: dto.name, nameKey }),
      ...(dto.muscleGroup !== undefined && { muscleGroup: dto.muscleGroup }),
      ...(dto.equipment !== undefined && { equipment: dto.equipment || null }),
      ...(dto.videoUrl !== undefined && { videoUrl: dto.videoUrl || null }),
      ...(dto.notes !== undefined && { notes: dto.notes || null }),
    });
    return toLibraryItemView(row);
  }

  /**
   * Deleting is always allowed, however many programmes used the entry: the
   * relation is `SetNull`, so the exercises keep their name, sets and video
   * and only lose the back-reference. Pruning a catalogue is not an edit to
   * anyone's plan.
   */
  async remove(trainerId: string, id: string): Promise<void> {
    await this.getOwnedOrThrow(trainerId, id);
    await this.library.delete(id);
  }

  // ── Used by the program builder (F11 auto-add) ─────────────────────────

  /** Verifies an entry belongs to this trainer, for linking a new exercise. */
  async getOwnedOrThrow(trainerId: string, id: string): Promise<LibraryItemRow> {
    const row = await this.library.findByIdForTrainer(id, trainerId);
    if (!row) {
      throw new NotFoundException('التمرين غير موجود في مكتبتك');
    }
    return row;
  }

  /**
   * Returns the entry for `name`, creating it if the trainer has not used that
   * exercise before. This is what makes the library fill itself as the trainer
   * works rather than as a separate chore.
   *
   * Never overwrites an existing entry: a name typed in passing must not
   * clobber the muscle group and video the trainer curated earlier.
   */
  async ensure(trainerId: string, name: string): Promise<LibraryItemRow | null> {
    const nameKey = exerciseNameKey(name);
    if (!nameKey) {
      return null;
    }

    const existing = await this.library.findByKey(trainerId, nameKey);
    if (existing) {
      return existing;
    }

    try {
      return await this.library.create(trainerId, {
        name,
        nameKey,
        muscleGroup: 'OTHER',
        equipment: null,
        videoUrl: null,
        notes: null,
      });
    } catch (error) {
      // Two tabs adding the same exercise at once: the loser re-reads instead
      // of failing the exercise it was really there to create.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.library.findByKey(trainerId, nameKey);
      }
      throw error;
    }
  }

  /**
   * The DTO already enforces a minimum length, so this only fires for a name
   * made entirely of diacritics or tatweel — two characters that normalise
   * away to nothing and would leave an unfindable entry behind.
   */
  private keyOrThrow(name: string): string {
    const nameKey = exerciseNameKey(name);
    if (!nameKey) {
      throw new BadRequestException('اسم التمرين يجب أن يحتوي على حروف');
    }
    return nameKey;
  }
}
