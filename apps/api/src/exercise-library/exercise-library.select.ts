import { Prisma } from '@prisma/client';

/**
 * One library entry plus how many exercises point at it. The count is what
 * tells the trainer whether deleting an entry matters, so it is never omitted
 * — there is no cheaper variant of this row worth maintaining.
 */
export const libraryItemSelect = {
  id: true,
  name: true,
  muscleGroup: true,
  equipment: true,
  videoUrl: true,
  notes: true,
  updatedAt: true,
  _count: { select: { exercises: true } },
} satisfies Prisma.ExerciseLibraryItemSelect;

export type LibraryItemRow = Prisma.ExerciseLibraryItemGetPayload<{
  select: typeof libraryItemSelect;
}>;
