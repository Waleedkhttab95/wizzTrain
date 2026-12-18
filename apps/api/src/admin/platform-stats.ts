import { ADMIN_SIGNUP_WEEKS } from '@wizzapp/shared';
import type { AdminOverview, AdminSignupPoint } from '@wizzapp/shared';
import { addDays, startOfUtcDay, toIsoDate } from '../common/utils/date.util';
import type { PlatformCounts } from './admin.repository';

/** This many days without a log is "quiet", matching the roster's `behind`. */
export const QUIET_AFTER_DAYS = 3;

/** The rolling window the dashboard reads as "this week". */
export const ACTIVITY_WINDOW_DAYS = 7;

/**
 * The first day of the oldest signup week the dashboard plots.
 *
 * Weeks are counted back from the start of the current week, so the newest
 * bucket is the week in progress and every other bucket is a whole one. It is
 * also the lower bound the signup query uses, which is why it is exported: the
 * query and the bucketing must agree about where the window begins, or the
 * oldest bar is a partial week pretending to be a whole one.
 */
export function signupWindowStart(weekStart: Date): Date {
  return addDays(startOfUtcDay(weekStart), -(ADMIN_SIGNUP_WEEKS - 1) * 7);
}

/**
 * Buckets account-creation timestamps into the weeks the dashboard plots.
 *
 * Every week in the window appears, including the empty ones: a strip that
 * silently omits a quiet week reads as a shorter history rather than a flat
 * one, which is the opposite of what it is for.
 *
 * `weekStart` is the first day of the current week, resolved by the caller
 * from the platform's week-start day — this does no week arithmetic of its own
 * beyond stepping seven days at a time.
 */
export function bucketSignups(
  coaches: Date[],
  trainees: Date[],
  weekStart: Date,
): AdminSignupPoint[] {
  const firstBucket = signupWindowStart(weekStart);

  const points: AdminSignupPoint[] = [];
  for (let index = 0; index < ADMIN_SIGNUP_WEEKS; index += 1) {
    points.push({
      weekStart: toIsoDate(addDays(firstBucket, index * 7)),
      coaches: 0,
      trainees: 0,
    });
  }

  const indexOf = (at: Date): number => {
    const days = Math.floor(
      (startOfUtcDay(at).getTime() - firstBucket.getTime()) / (24 * 60 * 60 * 1000),
    );
    // Anything older than the window, or dated into the future by a clock
    // skew, simply does not belong on a strip of the last eight weeks.
    if (days < 0) return -1;
    const bucket = Math.floor(days / 7);
    return bucket < ADMIN_SIGNUP_WEEKS ? bucket : -1;
  };

  for (const at of coaches) {
    const bucket = indexOf(at);
    if (bucket >= 0) points[bucket].coaches += 1;
  }
  for (const at of trainees) {
    const bucket = indexOf(at);
    if (bucket >= 0) points[bucket].trainees += 1;
  }

  return points;
}

/** A check-in assignment, or a submission, reduced to the pair that identifies it. */
export interface CheckInPair {
  clientId: string;
  formId: string;
}

/**
 * How many of `assignments` were answered by something in `submissions`.
 *
 * Both sides are (client, form) pairs so that the rate is a ratio between
 * comparable things. Counting raw submissions instead let a single assignment
 * contribute twice — a late submission for last period and an early one for
 * this period both fall inside a seven-day window, which the submission's own
 * `@@unique([clientId, formId, periodStart])` expressly allows — and the
 * dashboard then showed a submission rate above 100%.
 *
 * The result is a subset of `assignments`, so the rate cannot exceed 1 by
 * construction rather than by clamping a figure that was already wrong.
 */
export function countAnswered(assignments: CheckInPair[], submissions: CheckInPair[]): number {
  const submitted = new Set(submissions.map(keyOf));
  return assignments.filter((pair) => submitted.has(keyOf(pair))).length;
}

/** NUL-joined: neither id can contain one, so the pair cannot be ambiguous. */
function keyOf(pair: CheckInPair): string {
  return `${pair.clientId}\u0000${pair.formId}`;
}

/**
 * Turns the raw counts into the dashboard's shape.
 *
 * Pure, and separate from the repository, because the derived figures are
 * where the mistakes live: "active" is a subtraction, and a rate over zero
 * assignments is null rather than 0% — "nobody has been asked to check in" and
 * "nobody checked in" are different facts, and showing the second for the
 * first would have an operator chasing coaches who are doing nothing wrong.
 */
export function toOverview(
  counts: PlatformCounts,
  signups: AdminSignupPoint[],
  asOf: Date,
): AdminOverview {
  return {
    asOf: toIsoDate(asOf),
    coaches: {
      total: counts.coachesTotal,
      active: counts.coachesTotal - counts.coachesDeactivated,
      deactivated: counts.coachesDeactivated,
      pendingSetup: counts.coachesPendingSetup,
    },
    trainees: {
      total: counts.traineesTotal,
      active: counts.traineesTotal - counts.traineesArchived,
      archived: counts.traineesArchived,
      pendingInvite: counts.traineesPendingInvite,
    },
    activity: {
      loggedToday: counts.loggedToday,
      loggedThisWeek: counts.loggedThisWeek,
      quiet: counts.quiet,
      activePrograms: counts.activePrograms,
      publishedPrograms: counts.publishedPrograms,
    },
    checkIns: {
      assigned: counts.assignedCheckIns,
      submittedThisWeek: counts.checkInsSubmittedRecently,
      rate:
        counts.assignedCheckIns === 0
          ? null
          : counts.checkInsSubmittedRecently / counts.assignedCheckIns,
    },
    signups,
  };
}
