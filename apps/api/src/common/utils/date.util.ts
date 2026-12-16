/**
 * Date helpers for the platform. Everything here works in **UTC** and treats a
 * "day" as a calendar date with no time component, matching the `@db.Date`
 * column used by DailyLog. Using UTC consistently keeps `logDate` stable no
 * matter which timezone the API server or the client browser runs in.
 *
 * Week arithmetic is **not** here: it lives in `@wizzapp/shared` because the
 * web app computes week identifiers too, and the two must never disagree.
 * `WEEK_START_DAY` is only the default. Each trainer chooses the day their
 * own week starts, so anything slicing a real week builds its own helpers
 * with `createWeekMath(day)` rather than reaching for the bare exports below.
 */

export {
  WEEK_START_DAY,
  createWeekMath,
  addDays,
  formatWeekId,
  parseWeekId,
  previousWeek,
  shiftWeekId,
  startOfUtcDay,
  startOfWeek,
  weekNumberOf,
  weekRangeOf,
  weekYearOf,
  type WeekRange,
} from '@wizzapp/shared';

/** `YYYY-MM-DD` → a UTC midnight Date. Throws on anything else. */
export function parseIsoDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new RangeError(`Expected a YYYY-MM-DD date, received "${value}"`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`"${value}" is not a valid date`);
  }
  // V8 silently rolls impossible dates over ("2026-02-31" becomes March 3rd),
  // so confirm the parsed date is the one that was asked for.
  if (date.toISOString().slice(0, 10) !== value) {
    throw new RangeError(`"${value}" is not a valid calendar date`);
  }
  return date;
}

/** A Date → `YYYY-MM-DD` in UTC. */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
