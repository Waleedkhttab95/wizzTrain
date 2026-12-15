import type { ExerciseLibraryItemView } from '@wizzapp/shared';
import type { LibraryItemRow } from './exercise-library.select';

export function toLibraryItemView(row: LibraryItemRow): ExerciseLibraryItemView {
  return {
    id: row.id,
    name: row.name,
    muscleGroup: row.muscleGroup,
    equipment: row.equipment,
    videoUrl: row.videoUrl,
    notes: row.notes,
    usageCount: row._count.exercises,
    updatedAt: row.updatedAt.toISOString(),
  };
}
