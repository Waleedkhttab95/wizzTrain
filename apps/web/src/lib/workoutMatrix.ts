import type { ExerciseLogView, WeekMath, WorkoutProgramView } from '@wizzapp/shared';
import { localDateOf } from './workoutDay';
import { weekIdOf } from './trainerWeek';

/**
 * How many week columns are shown before the trainer asks for the rest.
 *
 * Eight weeks is two training blocks — enough to see a progression run its
 * course — and it still fits a desktop table without scrolling. Everything
 * older stays one click away rather than being dropped.
 */
export const DEFAULT_WEEKS = 8;

export interface MatrixCell {
  /** The week's working weight: the heaviest set actually logged. */
  weightKg: number | null;
  /** Reps per set, in planned order. A null is a set with no number on it. */
  reps: (number | null)[];
  /** Change from the last week this exercise carried a weight — not the previous column. */
  deltaKg: number | null;
  /** The date those numbers come from, for the cell's tooltip. */
  date: string;
  /** True when the exercise was logged more than once that week. */
  repeated: boolean;
}

export interface MatrixRow {
  exercise: string;
  plannedSets: number;
  plannedReps: string;
  /** One slot per week in `weeks`, null where nothing was logged. */
  cells: (MatrixCell | null)[];
}

export interface MatrixBlock {
  /** The programme day: «تمرين#1». One table each, as the trainer's own sheet has. */
  dayLabel: string;
  rows: MatrixRow[];
}

export interface WorkoutMatrix {
  /** Week ids, oldest first — the order the columns are read in. */
  weeks: string[];
  /** The first day of each week, `YYYY-MM-DD`, for labelling. */
  weekStarts: string[];
  blocks: MatrixBlock[];
  /** Weeks that exist but are not in `weeks` because of the cap. */
  hiddenWeeks: number;
}

interface Session {
  date: string;
  week: string;
  dayLabel: string;
  exercise: string;
  plannedSets: number;
  plannedReps: string;
  sets: ExerciseLogView[];
}

/**
 * What the client lifted, as the sheet a coach actually keeps: one table per
 * programme day, a row per exercise, and a column per week.
 *
 * The session-by-session list this replaces answered "what happened on the
 * 22nd". The question a coach asks is "is the bench going up", and that one
 * is read across a row — which is why every paper and spreadsheet coaching
 * log ever written is shaped this way.
 *
 * Progress is followed by **exercise name across programmes**, so starting a
 * new block does not restart the history: the bench press in this block is
 * the bench press from the last one.
 */
export function workoutMatrix(
  programs: WorkoutProgramView[],
  weeks: WeekMath,
  limit: number = DEFAULT_WEEKS,
): WorkoutMatrix {
  // One session per exercise per date: every set of a day's bench press is
  // one cell, not three rows.
  const byKey = new Map<string, Session>();

  for (const program of programs) {
    for (const day of program.days) {
      for (const exercise of day.exercises) {
        for (const log of exercise.logs) {
          const date = localDateOf(log.completedAt);
          const key = `${date}\u0000${normalise(exercise.name)}`;
          const session = byKey.get(key) ?? {
            date,
            week: weekIdOf(weeks, date),
            dayLabel: day.dayLabel,
            exercise: exercise.name,
            plannedSets: exercise.sets,
            plannedReps: exercise.reps,
            sets: [],
          };
          session.sets.push(log);
          byKey.set(key, session);
        }
      }
    }
  }

  const sessions = [...byKey.values()]
    .map((s) => ({ ...s, sets: [...s.sets].sort((a, b) => a.setNumber - b.setNumber) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (sessions.length === 0) {
    return { weeks: [], weekStarts: [], blocks: [], hiddenWeeks: 0 };
  }

  // The columns run continuously from the first week trained to the last,
  // **including weeks with nothing in them**. A skipped week has to occupy a
  // column: drop it and two columns sit side by side as though they were
  // consecutive, so a fortnight's gap reads as a week of no progress. The
  // empty column is the honest version, and it is information in itself.
  const present = [...new Set(sessions.map((s) => s.week))].sort();
  const allWeeks = weeksBetween(weeks, present[0], present[present.length - 1]) ?? present;
  const shown = allWeeks.slice(Math.max(0, allWeeks.length - limit));
  const columnOf = new Map(shown.map((week, index) => [week, index]));

  // One row per exercise, filed under the day it is trained on. A day label
  // and an exercise name together identify a row; the newest programme's
  // label wins if an exercise moved between days, because that is where the
  // trainer will look for it.
  const blocks = new Map<string, Map<string, MatrixRow>>();
  const rowDay = new Map<string, string>();
  for (const session of sessions) rowDay.set(normalise(session.exercise), session.dayLabel);

  // Deltas run over every week on record, not only the shown ones, so the
  // leftmost visible column still reports the step that reached it.
  const lastWeight = new Map<string, number>();
  // Only the latest session of a week fills its cell — that is where the
  // week ended up — but an earlier one in the same week is still flagged.
  const seenInWeek = new Set<string>();

  for (const session of sessions) {
    const key = normalise(session.exercise);
    const weight = heaviest(session.sets);
    const previous = lastWeight.get(key);
    const delta =
      weight !== null && previous !== undefined ? round1(weight - previous) : null;
    if (weight !== null) lastWeight.set(key, weight);

    const column = columnOf.get(session.week);
    if (column === undefined) continue;

    const dayLabel = rowDay.get(key) ?? session.dayLabel;
    const block = blocks.get(dayLabel) ?? new Map<string, MatrixRow>();
    const row =
      block.get(key) ??
      ({
        exercise: session.exercise,
        plannedSets: session.plannedSets,
        plannedReps: session.plannedReps,
        cells: Array.from({ length: shown.length }, () => null),
      } satisfies MatrixRow);

    const weekKey = `${key}\u0000${session.week}`;
    const repeated = seenInWeek.has(weekKey);
    seenInWeek.add(weekKey);

    row.cells[column] = {
      weightKg: weight,
      reps: session.sets.map((set) => set.actualReps),
      deltaKg: delta,
      date: session.date,
      repeated,
    };
    // A later session overwrites, so the row keeps the newest plan it was
    // logged against rather than the first one on record.
    row.plannedSets = session.plannedSets;
    row.plannedReps = session.plannedReps;
    block.set(key, row);
    blocks.set(dayLabel, block);
  }

  return {
    weeks: shown,
    weekStarts: shown.map((week) => startOf(weeks, week)),
    blocks: [...blocks.entries()].map(([dayLabel, rows]) => ({
      dayLabel,
      rows: [...rows.values()],
    })),
    hiddenWeeks: allWeeks.length - shown.length,
  };
}

/**
 * Every week id from `first` to `last` inclusive.
 *
 * Returns null rather than looping forever if stepping never arrives — a
 * malformed week id should cost the gap columns, not the whole table.
 */
function weeksBetween(weeks: WeekMath, first: string, last: string): string[] | null {
  const out = [first];
  let cursor = first;
  // Ten years of weeks is far past the point the cap has taken over anyway.
  for (let guard = 0; guard < 520; guard += 1) {
    if (cursor === last) return out;
    try {
      cursor = weeks.shiftWeekId(cursor, 1);
    } catch {
      return null;
    }
    out.push(cursor);
  }
  return null;
}

function startOf(weeks: WeekMath, week: string): string {
  return weeks.parseWeekId(week).start.toISOString().slice(0, 10);
}

function normalise(name: string): string {
  return name.trim().toLowerCase();
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** The heaviest weight across a session's sets, or null if none carried one. */
function heaviest(sets: ExerciseLogView[]): number | null {
  const weights = sets
    .map((set) => set.actualWeightKg)
    .filter((weight): weight is number => weight !== null);
  return weights.length === 0 ? null : Math.max(...weights);
}
