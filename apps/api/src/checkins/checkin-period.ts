import type { CheckInCadence, CheckInSchedule, CheckInStatus, WeekStartDay } from '@wizzapp/shared';
import { addDays, createWeekMath, parseIsoDate, toIsoDate } from '../common/utils/date.util';

export interface CheckInPeriod {
  /** First day of the period, `YYYY-MM-DD`. */
  periodStart: string;
  /** The calendar date the answers are expected, `YYYY-MM-DD`. */
  dueDate: string;
  status: CheckInStatus;
}

/** ISO day of the week for a UTC date: 1 = Monday … 7 = Sunday. */
function isoDay(date: Date): number {
  return ((date.getUTCDay() + 6) % 7) + 1;
}

/** Whole days from `from` to `to`. Both are UTC midnights, so this is exact. */
function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

function statusOn(today: Date, due: Date): CheckInStatus {
  if (today.getTime() < due.getTime()) return 'UPCOMING';
  return today.getTime() === due.getTime() ? 'DUE' : 'OVERDUE';
}

/**
 * Where one assignment stands on a given day.
 *
 * Four cadences, one shape of answer: the period this day falls in, the date
 * the answers are expected, and how the two compare. `periodStart` is what
 * the submission is filed under, so it has to be derivable from the day alone
 * — no cadence may depend on when the client last submitted, or a missed
 * period would shift every period after it.
 *
 * **Nothing here looks at a previous period.** An unanswered check-in from
 * last week does not become this week's problem; it is a period with no
 * submission, which is what the trainer's history shows as a gap. Carrying
 * debt forward would mean a trainee who missed one fortnight sees two
 * measurement check-ins due at once, which is how people stop opening the app.
 */
export function periodFor(
  today: Date,
  weekStartDay: WeekStartDay,
  schedule: CheckInSchedule,
): CheckInPeriod {
  switch (schedule.cadence) {
    case 'DAILY': {
      // The day is both the period and the deadline, so a daily check-in is
      // DUE from the moment it opens and never anything else. It cannot run
      // late: at midnight it is not overdue, it is yesterday's.
      const iso = toIsoDate(today);
      return { periodStart: iso, dueDate: iso, status: 'DUE' };
    }

    case 'WEEKLY': {
      // The week is the trainer's — `weekStartDay` decides where it begins —
      // and `dueDayOfWeek` names a day inside it, which is why the due date is
      // found by walking forward from the start rather than by assuming it is
      // the last day. A due day that falls on the start day is day zero of the
      // week, not day seven: `(due - start + 7) % 7` keeps that distinction.
      const start = createWeekMath(weekStartDay).startOfWeek(today);
      const due = addDays(start, (schedule.dueDayOfWeek - weekStartDay + 7) % 7);
      return {
        periodStart: toIsoDate(start),
        dueDate: toIsoDate(due),
        status: statusOn(today, due),
      };
    }

    case 'EVERY_N_DAYS': {
      // A rolling cycle counted from the day the trainer set it up. The anchor
      // is what makes "every ten days" answerable — ten days from *when* — and
      // it is per assignment, so two trainees on the same form keep their own
      // cycles rather than sharing one.
      const anchor = parseIsoDate(schedule.anchorDate);
      const n = schedule.intervalDays;

      // An anchor in the future means the first cycle has not opened yet.
      const elapsed = daysBetween(anchor, today);
      const index = elapsed < 0 ? 0 : Math.floor(elapsed / n);
      const start = addDays(anchor, index * n);

      // Due on the cycle's **last** day, not its first. The cycle is a window
      // the trainee may fill any time inside, and a measurement asked for on
      // day one would read as nine days overdue by day ten. It follows that an
      // interval check-in never reports OVERDUE: the window closes and the next
      // one opens, and a period nobody answered shows as a gap in the history.
      const due = addDays(start, n - 1);
      return {
        periodStart: toIsoDate(start),
        dueDate: toIsoDate(due),
        status: statusOn(today, due),
      };
    }

    case 'MONTHLY': {
      // The calendar month is the period; the trainer names a day inside it.
      // `dueDayOfMonth` is capped at 28 upstream, so this date exists in every
      // month and no month silently skips its check-in.
      const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1, 0, 0, 0, 0));
      const due = addDays(start, schedule.dueDayOfMonth - 1);
      return {
        periodStart: toIsoDate(start),
        dueDate: toIsoDate(due),
        status: statusOn(today, due),
      };
    }
  }
}

/**
 * The schedule stored on an assignment row, as the union the rest of the code
 * reads.
 *
 * Postgres cannot express "exactly one of these four columns matters", so the
 * row carries all of them and this is the one place that decides which to
 * trust. A row whose cadence does not match its columns — a WEEKLY row whose
 * `dueDayOfWeek` is null, which only a hand-written UPDATE could produce —
 * falls back to a sane value rather than throwing, because a trainer's whole
 * roster failing to load is a worse outcome than one check-in landing on
 * Monday.
 */
export function scheduleOf(row: {
  cadence: CheckInCadence;
  dueDayOfWeek: number | null;
  intervalDays: number | null;
  anchorDate: Date | null;
  dueDayOfMonth: number | null;
}): CheckInSchedule {
  switch (row.cadence) {
    case 'DAILY':
      return { cadence: 'DAILY' };
    case 'EVERY_N_DAYS':
      return {
        cadence: 'EVERY_N_DAYS',
        intervalDays: row.intervalDays ?? 14,
        anchorDate: toIsoDate(row.anchorDate ?? new Date(0)),
      };
    case 'MONTHLY':
      return { cadence: 'MONTHLY', dueDayOfMonth: row.dueDayOfMonth ?? 1 };
    case 'WEEKLY':
    default:
      return { cadence: 'WEEKLY', dueDayOfWeek: row.dueDayOfWeek ?? 1 };
  }
}

export { isoDay };
