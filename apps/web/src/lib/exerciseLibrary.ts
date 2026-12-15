'use client';

import { ApiRoutes, type ExerciseLibraryItemView, type MuscleGroup } from '@wizzapp/shared';
import { useEffect, useState } from 'react';
import { api } from './api';

/** Arabic labels for the muscle groups, in the order the pickers show them. */
export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  CHEST: 'صدر',
  BACK: 'ظهر',
  SHOULDERS: 'أكتاف',
  ARMS: 'ذراعين',
  LEGS: 'أرجل',
  GLUTES: 'أرداف',
  CORE: 'عضلات الوسط',
  CARDIO: 'كارديو',
  FULL_BODY: 'كامل الجسم',
  OTHER: 'غير مصنّف',
};

export function searchLibrary(
  filter: { q?: string; muscleGroup?: MuscleGroup },
  signal?: AbortSignal,
): Promise<ExerciseLibraryItemView[]> {
  return api.get<ExerciseLibraryItemView[]>(
    ApiRoutes.exerciseLibrary.list,
    { q: filter.q, muscleGroup: filter.muscleGroup },
    signal,
  );
}

/**
 * Long enough that a trainer typing a full exercise name fires one request
 * rather than ten, short enough that the list is there by the time they look
 * up from the keyboard.
 */
const DEBOUNCE_MS = 180;

/**
 * Suggestions for the exercise-name field. Returns the trainer's most-used
 * exercises while the box is still empty, which is the point: the first thing
 * they see is what they reach for every week.
 */
export function useExerciseSuggestions(
  query: string,
  enabled: boolean,
): { items: ExerciseLibraryItemView[]; loading: boolean } {
  const [items, setItems] = useState<ExerciseLibraryItemView[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setItems([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = setTimeout(() => {
      searchLibrary({ q: query || undefined }, controller.signal)
        .then((rows) => {
          if (!controller.signal.aborted) setItems(rows);
        })
        .catch(() => {
          // A failed lookup is not worth an error banner: the field still
          // works, it just stops suggesting.
          if (!controller.signal.aborted) setItems([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled]);

  return { items, loading };
}
