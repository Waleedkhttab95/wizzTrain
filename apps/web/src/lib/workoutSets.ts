import { EXERCISE_MAX_SETS, type ExerciseLogView, type ExerciseSetInput } from '@wizzapp/shared';
import { parseReps, parseWeight } from './workoutEntry';

/** One row of the entry grid, as the client is typing it. */
export interface SetRow {
  setNumber: number;
  weight: string;
  reps: string;
}

/**
 * The rows to put on screen: one per set the trainer planned.
 *
 * Grown, never shrunk, to cover what is already recorded. A client who did a
 * fourth set the plan did not ask for keeps it on screen — hiding it would
 * silently delete it the next time they pressed save, since saving replaces
 * the day.
 */
export function rowsFor(plannedSets: number, logs: ExerciseLogView[]): SetRow[] {
  const byNumber = new Map(logs.map((log) => [log.setNumber, log]));
  const highestLogged = logs.reduce((max, log) => Math.max(max, log.setNumber), 0);
  const count = Math.min(Math.max(plannedSets, highestLogged, 1), EXERCISE_MAX_SETS);

  return Array.from({ length: count }, (_, index) => {
    const log = byNumber.get(index + 1);
    return {
      setNumber: index + 1,
      weight: log?.actualWeightKg != null ? String(log.actualWeightKg) : '',
      reps: log?.actualReps != null ? String(log.actualReps) : '',
    };
  });
}

export type ParsedSets =
  | { ok: true; sets: ExerciseSetInput[] }
  | { ok: false; setNumber: number; field: 'weight' | 'reps'; problem: string };

/**
 * Reads the grid, refusing the whole save if any cell is not a number.
 *
 * It reports the first bad cell rather than a count, because the client has
 * to go and fix that one anyway, and "الجولة 2" tells them where to look.
 */
export function parseRows(rows: SetRow[]): ParsedSets {
  const sets: ExerciseSetInput[] = [];

  for (const row of rows) {
    const weight = parseWeight(row.weight);
    if (!weight.ok) {
      return { ok: false, setNumber: row.setNumber, field: 'weight', problem: weight.problem };
    }

    const reps = parseReps(row.reps);
    if (!reps.ok) {
      return { ok: false, setNumber: row.setNumber, field: 'reps', problem: reps.problem };
    }

    sets.push({ setNumber: row.setNumber, weightKg: weight.kg, reps: reps.count });
  }

  return { ok: true, sets };
}

/** How many of the rows carry anything, for the card's own "done" state. */
export function filledCount(rows: SetRow[]): number {
  return rows.filter((row) => row.weight.trim() !== '' || row.reps.trim() !== '').length;
}

/**
 * Carries the previous set's weight down into blank rows below it.
 *
 * Sets are usually the same weight, so typing it once and having the rest
 * follow is the difference between one entry and four. Only blanks are
 * touched: a weight the client typed is never overwritten.
 */
export function carryWeightDown(rows: SetRow[], fromIndex: number): SetRow[] {
  const source = rows[fromIndex]?.weight.trim();
  if (!source) return rows;

  return rows.map((row, index) =>
    index > fromIndex && row.weight.trim() === '' ? { ...row, weight: source } : row,
  );
}
