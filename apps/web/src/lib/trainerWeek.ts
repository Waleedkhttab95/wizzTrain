import { WEEK_START_DAY, createWeekMath, type WeekMath, type WeekStartDay } from '@wizzapp/shared';

/**
 * Week arithmetic in the trainer's own calendar.
 *
 * The week start is the trainer's setting, not a constant, and a week
 * identifier means nothing without the calendar it was written in: ask the
 * server for `2026-W51` computed on ISO Monday weeks and a Sunday-start
 * trainer's server answers about a different seven days. The weekly screen
 * did exactly that once and silently showed the week after.
 *
 * Everything here takes the math as an argument so there is no bound
 * instance for a caller to reach for by mistake.
 */
export function weekMathFor(weekStartDay: WeekStartDay | undefined): WeekMath {
  // Undefined means the settings read failed; the default is what a trainer
  // who has never touched the setting has anyway.
  return createWeekMath(weekStartDay ?? WEEK_START_DAY);
}

/** A plain `YYYY-MM-DD` read as that calendar day, not as a local moment. */
export function utcDay(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** The identifier for the week a given day falls in. */
export function weekIdOf(weeks: WeekMath, iso: string): string {
  return weeks.formatWeekId(utcDay(iso));
}

/**
 * Steps a week identifier, staying put rather than throwing.
 *
 * The week picker steps blindly; an identifier that does not exist (week 53
 * of a 52-week year) must not throw inside a click handler.
 */
export function stepWeek(weeks: WeekMath, week: string, delta: number): string {
  try {
    return weeks.shiftWeekId(week, delta);
  } catch {
    return week;
  }
}

/** The first and last day a week identifier spans, as `YYYY-MM-DD`. */
export function weekBounds(weeks: WeekMath, week: string): { start: string; end: string } {
  const range = weeks.parseWeekId(week);
  return { start: isoDay(range.start), end: isoDay(range.end) };
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}
