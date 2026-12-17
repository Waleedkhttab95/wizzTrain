import type { ExerciseLogView, WorkoutProgramView } from '@wizzapp/shared';
import { localDateOf } from './workoutDay';

export interface HistoryEntry {
  /**
   * The sets performed, in planned order.
   *
   * One entry is one exercise on one date, however many sets that took. A
   * log row is a single set now, so grouping here is what stops the trainer
   * seeing "بنش برس" three times in a row with no indication they were the
   * same exercise.
   */
  sets: ExerciseLogView[];
  exercise: string;
  /** What the programme asked for. */
  plannedSets: number;
  reps: string;
  /**
   * Change since the last date this exercise was logged with a weight.
   *
   * Compared on the heaviest set of each date rather than the first: the top
   * set is what a trainer means by "the bench went up", and it does not move
   * just because a warm-up was or was not written down.
   */
  deltaKg: number | null;
}

export interface HistorySession {
  /** Local calendar date, `YYYY-MM-DD`. */
  date: string;
  /** The programme days trained that date — normally one. */
  dayLabels: string[];
  entries: HistoryEntry[];
}

/**
 * Everything a client has logged, as sessions, newest first.
 *
 * Takes all of their programmes: starting a new one must not make the lifts
 * from the last one disappear. Progress is followed by exercise name for the
 * same reason — the bench press in this block is the one from the last block.
 */
export function workoutHistory(programs: WorkoutProgramView[]): HistorySession[] {
  // One group per exercise per date — every set of a session's bench press
  // belongs to the same entry.
  const groups = new Map<
    string,
    { date: string; dayLabel: string; exercise: string; plannedSets: number; reps: string; sets: ExerciseLogView[] }
  >();

  for (const program of programs) {
    for (const day of program.days) {
      for (const exercise of day.exercises) {
        for (const log of exercise.logs) {
          const date = localDateOf(log.completedAt);
          const key = `${date}\u0000${exercise.name.trim().toLowerCase()}`;
          const group = groups.get(key) ?? {
            date,
            dayLabel: day.dayLabel,
            exercise: exercise.name,
            plannedSets: exercise.sets,
            reps: exercise.reps,
            sets: [],
          };
          group.sets.push(log);
          groups.set(key, group);
        }
      }
    }
  }

  const ordered = [...groups.values()]
    .map((group) => ({ ...group, sets: [...group.sets].sort((a, b) => a.setNumber - b.setNumber) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const lastTop = new Map<string, number>();
  const sessions = new Map<string, HistorySession>();

  for (const group of ordered) {
    const key = group.exercise.trim().toLowerCase();
    const before = lastTop.get(key);
    const top = heaviest(group.sets);
    if (top !== null) lastTop.set(key, top);

    const session = sessions.get(group.date) ?? { date: group.date, dayLabels: [], entries: [] };
    if (!session.dayLabels.includes(group.dayLabel)) session.dayLabels.push(group.dayLabel);
    session.entries.push({
      sets: group.sets,
      exercise: group.exercise,
      plannedSets: group.plannedSets,
      reps: group.reps,
      deltaKg:
        top !== null && before !== undefined ? Math.round((top - before) * 10) / 10 : null,
    });
    sessions.set(group.date, session);
  }

  return [...sessions.values()].reverse();
}

/** The heaviest weight in a session's sets, or null if none carried one. */
function heaviest(sets: ExerciseLogView[]): number | null {
  const weights = sets
    .map((set) => set.actualWeightKg)
    .filter((weight): weight is number => weight !== null);
  return weights.length === 0 ? null : Math.max(...weights);
}
