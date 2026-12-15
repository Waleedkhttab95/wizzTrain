import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { MuscleGroup } from '@wizzapp/shared';
import { PrismaService } from '../prisma/prisma.service';
import { libraryItemSelect, type LibraryItemRow } from './exercise-library.select';

/** The writable fields of a library entry, as the service hands them over. */
export interface LibraryItemInput {
  name: string;
  nameKey: string;
  muscleGroup: MuscleGroup;
  equipment: string | null;
  videoUrl: string | null;
  notes: string | null;
}

@Injectable()
export class ExerciseLibraryRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * `nameKey` is already normalised and lowercased, so a plain `contains`
   * matches "بنش" against "بنش برس مائل" without a case-insensitive scan.
   *
   * Ordered most-used first: the exercise a trainer reaches for every week
   * should be the first row, not the one that sorts earliest in the alphabet.
   */
  search(
    trainerId: string,
    filter: { nameKey?: string; muscleGroup?: MuscleGroup; take: number },
  ): Promise<LibraryItemRow[]> {
    return this.prisma.exerciseLibraryItem.findMany({
      where: {
        trainerId,
        ...(filter.muscleGroup && { muscleGroup: filter.muscleGroup }),
        ...(filter.nameKey && { nameKey: { contains: filter.nameKey } }),
      },
      orderBy: [{ exercises: { _count: 'desc' } }, { name: 'asc' }],
      take: filter.take,
      select: libraryItemSelect,
    });
  }

  findByIdForTrainer(id: string, trainerId: string): Promise<LibraryItemRow | null> {
    return this.prisma.exerciseLibraryItem.findFirst({
      where: { id, trainerId },
      select: libraryItemSelect,
    });
  }

  findByKey(trainerId: string, nameKey: string): Promise<LibraryItemRow | null> {
    return this.prisma.exerciseLibraryItem.findUnique({
      where: { trainerId_nameKey: { trainerId, nameKey } },
      select: libraryItemSelect,
    });
  }

  create(trainerId: string, data: LibraryItemInput): Promise<LibraryItemRow> {
    return this.prisma.exerciseLibraryItem.create({
      data: { trainerId, ...data },
      select: libraryItemSelect,
    });
  }

  update(id: string, data: Prisma.ExerciseLibraryItemUpdateInput): Promise<LibraryItemRow> {
    return this.prisma.exerciseLibraryItem.update({
      where: { id },
      data,
      select: libraryItemSelect,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.exerciseLibraryItem.delete({ where: { id } });
  }
}
