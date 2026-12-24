import { EXERCISE_MAX_SETS, type ExerciseLogView, type ExerciseSetInput } from '@wizzapp/shared';
import { localDateOf } from './workoutDay';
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


/** What the client did the last time they trained this exercise. */
export interface PreviousSession {
  /** Local calendar date, `YYYY-MM-DD`. */
  date: string;
  /** The sets performed that day, in planned order. */
  sets: ExerciseLogView[];
}

/**
 * The last session worth showing above the entry grid.
 *
 * A client standing at the rack wants one thing: what did I lift last time.
 * Without it they either guess or scroll back through their own history,
 * which is why the weight used to be copied down the grid — the wrong fix,
 * because it wrote numbers into sets nobody had done yet. Showing the last
 * session answers the question without touching what they are typing now.
 *
 * `today` is excluded: a client editing this morning's sets is asking about
 * the session before, not the one in front of them.
 *
 * A date where every set was saved blank is skipped rather than shown as the
 * answer. Those rows mean "did it, did not write the numbers down", so
 * reporting them as the last session would push the real numbers out of view
 * for a client who logs that way. The date travels with the result and is
 * always displayed, so what is on screen is never passed off as more recent
 * than it is.
 */
export function previousSession(
  logs: ExerciseLogView[],
  today: string,
): PreviousSession | null {
  const byDate = new Map<string, ExerciseLogView[]>();

  for (const log of logs) {
    const date = localDateOf(log.completedAt);
    if (date >= today) continue;
    const bucket = byDate.get(date);
    if (bucket) bucket.push(log);
    else byDate.set(date, [log]);
  }

  const dates = [...byDate.keys()]
    .filter((date) => byDate.get(date)!.some(hasNumbers))
    // ISO dates sort as text, newest last.
    .sort();

  const latest = dates.at(-1);
  if (latest === undefined) return null;

  return {
    date: latest,
    sets: [...byDate.get(latest)!].sort((a, b) => a.setNumber - b.setNumber),
  };
}

function hasNumbers(log: ExerciseLogView): boolean {
  return log.actualWeightKg !== null || log.actualReps !== null;
}
