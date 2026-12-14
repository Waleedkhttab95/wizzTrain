/**
 * Week arithmetic, shared by the API and the web app.
 *
 * It lives here because both sides compute week identifiers — the API to
 * aggregate a weekly summary, the web to drive the week picker — and a
 * disagreement between them shows up as a client silently reading the wrong
 * week's numbers. One definition, one constant, one answer.
 *
 * Everything works in **UTC** and treats a day as a calendar date with no time
 * component, matching the `@db.Date` columns.
 */

/**
 * Which day a week starts on: 1 = Monday … 7 = Sunday (ISO day numbering).
 *
 * **This is the one line to change.** Tech Spec v0.5 §13 flags it as an open
 * decision: the spec is written against ISO weeks, but a trainer in the Gulf
 * usually thinks of a week as starting Saturday or Sunday, and the right
 * answer is whichever day his weekly review actually happens on.
 *
 * At 1 the functions below are exactly ISO-8601. At any other value they are
 * the natural generalisation: week 1 of a year is still the week containing
 * January 4th, and a week still belongs to the year its fourth day falls in,
 * so identifiers stay unique, ordered and round-trippable.
 *
 * Changing it changes how existing week identifiers resolve. Check-in
 * submissions (v0.5 F9) store a `periodStart`, so once those exist this is no
 * longer a free change — decide before they do.
 */
export const WEEK_START_DAY: WeekStartDay = 1;

export type WeekStartDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface WeekRange {
  /** Canonical identifier, e.g. `2026-W35`. */
  week: string;
  /** First day of the week, 00:00:00.000 UTC. */
  start: Date;
  /** Last day of the week, 00:00:00.000 UTC (inclusive). */
  end: Date;
  /** First day of the following week (exclusive upper bound). */
  endExclusive: Date;
}

/** Strips the time component, in UTC. */
export function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** ISO day of the week: 1 = Monday … 7 = Sunday. */
function isoDayOfWeek(date: Date): number {
  return ((date.getUTCDay() + 6) % 7) + 1;
}

export interface WeekMath {
  startOfWeek(date: Date): Date;
  weekYearOf(date: Date): number;
  weekNumberOf(date: Date): number;
  formatWeekId(date: Date): string;
  weekRangeOf(date: Date): WeekRange;
  parseWeekId(value: string): WeekRange;
  shiftWeekId(week: string, delta: number): string;
  previousWeek(range: WeekRange): WeekRange;
}

/**
 * Builds the week functions for a given start day.
 *
 * Application code should use the bound exports below rather than calling
 * this — it exists so the tests can check a Saturday-start week without
 * mocking a constant, which is the only way to know that changing
 * `WEEK_START_DAY` actually works before someone changes it in anger.
 */
export function createWeekMath(startDay: WeekStartDay): WeekMath {
  /** The first day (UTC) of the week containing `date`. */
  function startOfWeek(date: Date): Date {
    const day = startOfUtcDay(date);
    const offset = (isoDayOfWeek(day) - startDay + 7) % 7;
    return addDays(day, -offset);
  }

  /**
   * The year a week is numbered in, which can differ from the calendar year of
   * its first day — the last days of December often belong to week 1 of the
   * next year, and vice versa.
   *
   * The rule is the ISO one, stated generally: a week belongs to the year its
   * **fourth day** falls in, which is the year holding the majority of its
   * days. At `startDay = 1` that day is the Thursday, exactly as ISO-8601 says.
   */
  function weekYearOf(date: Date): number {
    return addDays(startOfWeek(date), 3).getUTCFullYear();
  }

  /** Week 1 of a year is the week containing January 4th — the ISO anchor. */
  function firstWeekStartOf(year: number): Date {
    return startOfWeek(new Date(Date.UTC(year, 0, 4)));
  }

  /** The week number (1–53) of `date` within its week-numbering year. */
  function weekNumberOf(date: Date): number {
    const diff = startOfWeek(date).getTime() - firstWeekStartOf(weekYearOf(date)).getTime();
    return Math.round(diff / (7 * MS_PER_DAY)) + 1;
  }

  /** A date → its week identifier, e.g. `2026-W35`. */
  function formatWeekId(date: Date): string {
    return `${weekYearOf(date)}-W${String(weekNumberOf(date)).padStart(2, '0')}`;
  }

  function rangeFrom(start: Date): WeekRange {
    return {
      week: formatWeekId(start),
      start,
      end: addDays(start, 6),
      endExclusive: addDays(start, 7),
    };
  }

  /** The week range containing `date`. */
  function weekRangeOf(date: Date): WeekRange {
    return rangeFrom(startOfWeek(date));
  }

  /**
   * Parses a week identifier (`YYYY-Www`, e.g. `2026-W35`; the `W` is
   * optional, so `2026-35` also works) into its range.
   *
   * Throws on a malformed identifier, and on week 53 of a year that has only
   * 52 — which is a real request a client can make by stepping past the end of
   * a year, and must not silently resolve to another year's week.
   */
  function parseWeekId(value: string): WeekRange {
    const match = /^(\d{4})-W?(\d{1,2})$/i.exec(value.trim());
    if (!match) {
      throw new RangeError(`Expected a week like "2026-W35", received "${value}"`);
    }

    const year = Number(match[1]);
    const week = Number(match[2]);
    if (week < 1 || week > 53) {
      throw new RangeError(`Week number must be between 1 and 53, received ${week}`);
    }

    const start = addDays(firstWeekStartOf(year), (week - 1) * 7);
    if (weekYearOf(start) !== year) {
      throw new RangeError(`Week ${week} does not exist in ${year}`);
    }

    return rangeFrom(start);
  }

  /** The week `delta` weeks away from `week`. Negative goes back. */
  function shiftWeekId(week: string, delta: number): string {
    return formatWeekId(addDays(parseWeekId(week).start, delta * 7));
  }

  /** The week immediately before `range`. */
  function previousWeek(range: WeekRange): WeekRange {
    return rangeFrom(addDays(range.start, -7));
  }

  return {
    startOfWeek,
    weekYearOf,
    weekNumberOf,
    formatWeekId,
    weekRangeOf,
    parseWeekId,
    shiftWeekId,
    previousWeek,
  };
}

const weekMath = createWeekMath(WEEK_START_DAY);

export const startOfWeek = weekMath.startOfWeek;
export const weekYearOf = weekMath.weekYearOf;
export const weekNumberOf = weekMath.weekNumberOf;
export const formatWeekId = weekMath.formatWeekId;
export const weekRangeOf = weekMath.weekRangeOf;
export const parseWeekId = weekMath.parseWeekId;
export const shiftWeekId = weekMath.shiftWeekId;
export const previousWeek = weekMath.previousWeek;
