import type { ExerciseLogView, WorkoutProgramView } from '@wizzapp/shared';
import { localDateOf } from './workoutDay';

export interface HistoryEntry {
  log: ExerciseLogView;
  exercise: string;
  /** What the programme asked for. */
  sets: number;
  reps: string;
  /** Change in weight since the last time this exercise was logged with one. */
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
  const flat = programs
    .flatMap((program) => program.days)
    .flatMap((day) =>
      day.exercises.flatMap((exercise) =>
        exercise.logs.map((log) => ({ log, exercise, dayLabel: day.dayLabel })),
      ),
    )
    .sort((a, b) => a.log.completedAt.localeCompare(b.log.completedAt));

  const lastWeight = new Map<string, number>();
  const sessions = new Map<string, HistorySession>();

  for (const { log, exercise, dayLabel } of flat) {
    const key = exercise.name.trim().toLowerCase();
    const before = lastWeight.get(key);
    const weight = log.actualWeightKg;
    if (weight !== null) lastWeight.set(key, weight);

    const date = localDateOf(log.completedAt);
    const session = sessions.get(date) ?? { date, dayLabels: [], entries: [] };
    if (!session.dayLabels.includes(dayLabel)) session.dayLabels.push(dayLabel);
    session.entries.push({
      log,
      exercise: exercise.name,
      sets: exercise.sets,
      reps: exercise.reps,
      deltaKg:
        weight !== null && before !== undefined ? Math.round((weight - before) * 10) / 10 : null,
    });
    sessions.set(date, session);
  }

  return [...sessions.values()].reverse();
}
