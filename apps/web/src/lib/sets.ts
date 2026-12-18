/** The API's own ceiling for one exercise. */
const MAX_SETS = 50;

/**
 * Why a sets figure can't be saved, or null when it is fine. Both builders
 * used to turn anything unusable into 1 without saying so.
 */
export function setsProblem(raw: string): string | null {
  const value = /^\d+$/.test(raw.trim()) ? Number(raw) : 0;
  return value >= 1 && value <= MAX_SETS
    ? null
    : `عدد المجموعات يجب أن يكون رقمًا صحيحًا من 1 إلى ${MAX_SETS}`;
}

/** The first problem among the rows that will be saved; blank rows are dropped. */
export function firstSetsProblem(
  days: { exercises: { name: string; sets: string }[] }[],
): string | null {
  for (const exercise of days.flatMap((day) => day.exercises)) {
    const problem = exercise.name.trim() ? setsProblem(exercise.sets) : null;
    if (problem) return `«${exercise.name.trim()}»: ${problem}`;
  }
  return null;
}
