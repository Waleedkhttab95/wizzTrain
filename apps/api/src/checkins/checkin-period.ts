import type { CheckInStatus, WeekStartDay } from '@wizzapp/shared';
import { addDays, createWeekMath, toIsoDate } from '../common/utils/date.util';

export interface CheckInPeriod {
  /** First day of the week, `YYYY-MM-DD`. */
  periodStart: string;
  /** The calendar date the answers are expected, `YYYY-MM-DD`. */
  dueDate: string;
  status: CheckInStatus;
}

/** ISO day of the week for a UTC date: 1 = Monday … 7 = Sunday. */
function isoDay(date: Date): number {
  return ((date.getUTCDay() + 6) % 7) + 1;
}

/**
 * Where one assignment stands on a given day.
 *
 * The week is the trainer's — `weekStartDay` decides where it begins — and
 * `dueDayOfWeek` names a day inside it, which is why the due date is found by
 * walking forward from the start rather than by assuming it is the last day.
 * A due day that falls on the start day is day zero of the week, not day
 * seven: `(due - start + 7) % 7` keeps that distinction.
 *
 * `today` is the client's own week, so this never looks at a previous week.
 * An unanswered check-in from last week does not become this week's problem;
 * it is simply a week with no submission, which is what the trainer's summary
 * shows.
 */
export function periodFor(
  today: Date,
  weekStartDay: WeekStartDay,
  dueDayOfWeek: number,
): CheckInPeriod {
  const start = createWeekMath(weekStartDay).startOfWeek(today);
  const due = addDays(start, (dueDayOfWeek - weekStartDay + 7) % 7);

  const status: CheckInStatus =
    today.getTime() < due.getTime()
      ? 'UPCOMING'
      : today.getTime() === due.getTime()
        ? 'DUE'
        : 'OVERDUE';

  return { periodStart: toIsoDate(start), dueDate: toIsoDate(due), status };
}

export { isoDay };
