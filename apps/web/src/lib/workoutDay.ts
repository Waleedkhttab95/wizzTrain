import type { FinishedWorkoutView, WorkoutProgramView } from '@wizzapp/shared';
import { todayIso } from './format';

type Day = WorkoutProgramView['days'][number];

/**
 * Which training day to show "today".
 *
 * The backend deliberately gives a WorkoutDay no date — just a label and an
 * order — so this is the app's decision, not a lookup. It is read off the
 * exercise logs themselves, which puts it right on every device and lets it
 * tell a session under way from one finished on an earlier day:
 *
 * - something logged today → that day, however much of it is left;
 * - otherwise → the day after the one trained most recently.
 *
 * The client can always pick a different one.
 */
export function suggestedDay(program: WorkoutProgramView, today = todayIso()): Day | null {
  const days = program.days;
  if (days.length === 0) return null;

  let last = -1;
  let lastAt = '';
  days.forEach((day, index) => {
    for (const exercise of day.exercises) {
      for (const log of exercise.logs) {
        if (log.completedAt > lastAt) {
          lastAt = log.completedAt;
          last = index;
        }
      }
    }
  });

  if (last < 0) return days[0];
  return localDateOf(lastAt) === today ? days[last] : days[(last + 1) % days.length];
}

/** How many of the day's exercises have been logged today. */
export function doneToday(day: Day, today = todayIso()): number {
  return day.exercises.filter((exercise) =>
    exercise.logs.some((log) => localDateOf(log.completedAt) === today),
  ).length;
}

/**
 * Today's finished session, but only if it belongs to the day on screen.
 *
 * The client can page between days while one of them is finished. Without
 * this check the completion card follows them onto every other day, telling
 * someone looking at Thursday that they have finished it when what they
 * finished was Tuesday.
 */
export function finishedFor(
  program: WorkoutProgramView,
  dayId: string,
): FinishedWorkoutView | null {
  const finished = program.finishedToday;
  return finished && finished.dayId === dayId ? finished : null;
}

/** Local calendar date of a log timestamp, for "did this happen today?". */
export function localDateOf(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
