import { ADMIN_SIGNUP_WEEKS } from '@wizzapp/shared';
import { parseIsoDate } from '../common/utils/date.util';
import type { PlatformCounts } from './admin.repository';
import { bucketSignups, countAnswered, signupWindowStart, toOverview } from './platform-stats';

/** A Monday, so the buckets below line up with WEEK_START_DAY = 1. */
const WEEK_START = parseIsoDate('2026-12-14');

const at = (iso: string) => new Date(`${iso}T09:30:00.000Z`);

const NO_COUNTS: PlatformCounts = {
  coachesTotal: 0,
  coachesDeactivated: 0,
  coachesPendingSetup: 0,
  traineesTotal: 0,
  traineesArchived: 0,
  traineesPendingInvite: 0,
  loggedToday: 0,
  loggedThisWeek: 0,
  quiet: 0,
  activePrograms: 0,
  publishedPrograms: 0,
  assignedCheckIns: 0,
  checkInsSubmittedRecently: 0,
};

describe('signupWindowStart', () => {
  it('reaches back far enough that the oldest bucket is a whole week', () => {
    expect(signupWindowStart(WEEK_START)).toEqual(parseIsoDate('2026-10-26'));
  });

  /**
   * The query's lower bound and the bucketing both come from this function.
   * If they ever disagreed the oldest bar would be a partial week drawn as a
   * whole one — a silent wrong number, which is the worst kind on a dashboard.
   */
  it('is exactly the first bucket the strip plots', () => {
    const [oldest] = bucketSignups([], [], WEEK_START);
    expect(oldest.weekStart).toBe(signupWindowStart(WEEK_START).toISOString().slice(0, 10));
  });
});

describe('bucketSignups', () => {
  it('plots one point per week, oldest first, ending with the week in progress', () => {
    const points = bucketSignups([], [], WEEK_START);

    expect(points).toHaveLength(ADMIN_SIGNUP_WEEKS);
    expect(points[0].weekStart).toBe('2026-10-26');
    expect(points[ADMIN_SIGNUP_WEEKS - 1].weekStart).toBe('2026-12-14');
  });

  /** A strip that drops a quiet week reads as a shorter history, not a flat one. */
  it('keeps empty weeks rather than omitting them', () => {
    const points = bucketSignups([at('2026-12-15')], [], WEEK_START);

    expect(points.filter((point) => point.coaches === 0)).toHaveLength(ADMIN_SIGNUP_WEEKS - 1);
    expect(points[ADMIN_SIGNUP_WEEKS - 1].coaches).toBe(1);
  });

  it('files an account into the week its creation date falls in', () => {
    const points = bucketSignups(
      [at('2026-12-14'), at('2026-12-20')], // first and last day of the current week
      [at('2026-12-07')], // the week before
      WEEK_START,
    );

    expect(points[ADMIN_SIGNUP_WEEKS - 1]).toEqual({
      weekStart: '2026-12-14',
      coaches: 2,
      trainees: 0,
    });
    expect(points[ADMIN_SIGNUP_WEEKS - 2]).toEqual({
      weekStart: '2026-12-07',
      coaches: 0,
      trainees: 1,
    });
  });

  it('counts coaches and trainees separately in the same week', () => {
    const points = bucketSignups(
      [at('2026-12-16')],
      [at('2026-12-16'), at('2026-12-17')],
      WEEK_START,
    );

    expect(points[ADMIN_SIGNUP_WEEKS - 1]).toEqual({
      weekStart: '2026-12-14',
      coaches: 1,
      trainees: 2,
    });
  });

  it('drops anything older than the window instead of piling it into week one', () => {
    const points = bucketSignups([at('2026-01-01'), at('2026-10-25')], [], WEEK_START);

    expect(points.every((point) => point.coaches === 0)).toBe(true);
  });

  /** A clock skew on a replica should not invent a ninth bar. */
  it('drops a date past the end of the window', () => {
    const points = bucketSignups([at('2027-02-01')], [], WEEK_START);

    expect(points).toHaveLength(ADMIN_SIGNUP_WEEKS);
    expect(points.every((point) => point.coaches === 0)).toBe(true);
  });
});

describe('toOverview', () => {
  it('derives active counts by subtraction, not by a second query', () => {
    const overview = toOverview(
      {
        ...NO_COUNTS,
        coachesTotal: 7,
        coachesDeactivated: 2,
        traineesTotal: 40,
        traineesArchived: 9,
      },
      [],
      WEEK_START,
    );

    expect(overview.coaches).toEqual({ total: 7, active: 5, deactivated: 2, pendingSetup: 0 });
    expect(overview.trainees).toMatchObject({ total: 40, active: 31, archived: 9 });
  });

  /**
   * The distinction that matters: "nobody has been asked to check in" is not
   * "nobody checked in". Reporting 0% for the first would have an operator
   * chasing coaches who are doing nothing wrong.
   */
  it('reports a null check-in rate when nothing is assigned', () => {
    const overview = toOverview(NO_COUNTS, [], WEEK_START);

    expect(overview.checkIns).toEqual({ assigned: 0, submittedThisWeek: 0, rate: null });
  });

  it('reports 0 rather than null when check-ins are assigned and none came in', () => {
    const overview = toOverview({ ...NO_COUNTS, assignedCheckIns: 12 }, [], WEEK_START);

    expect(overview.checkIns.rate).toBe(0);
  });

  it('computes the submission rate over what was assigned', () => {
    const overview = toOverview(
      { ...NO_COUNTS, assignedCheckIns: 8, checkInsSubmittedRecently: 6 },
      [],
      WEEK_START,
    );

    expect(overview.checkIns.rate).toBeCloseTo(0.75);
  });

  it('stamps the day the figures were computed for', () => {
    expect(toOverview(NO_COUNTS, [], WEEK_START).asOf).toBe('2026-12-14');
  });
});

describe('countAnswered', () => {
  const pair = (clientId: string, formId: string) => ({ clientId, formId });

  it('counts an assignment once however many times its pair submitted', () => {
    // The bug this replaced: one weekly assignment can hold two submissions
    // inside a seven-day window — last period answered late, this period
    // answered early — and counting raw submissions put the rate at 200%.
    const assignments = [pair('c1', 'f1')];
    const submissions = [pair('c1', 'f1'), pair('c1', 'f1')];

    expect(countAnswered(assignments, submissions)).toBe(1);
  });

  it('never exceeds the number of assignments', () => {
    const assignments = [pair('c1', 'f1'), pair('c2', 'f1')];
    const submissions = [
      pair('c1', 'f1'),
      pair('c1', 'f1'),
      pair('c2', 'f1'),
      pair('c3', 'f1'),
      pair('c2', 'f2'),
    ];

    expect(countAnswered(assignments, submissions)).toBeLessThanOrEqual(assignments.length);
    expect(countAnswered(assignments, submissions)).toBe(2);
  });

  it('ignores a submission whose assignment is no longer active', () => {
    // c2's assignment was switched off, so it is absent from the denominator
    // and its submission must be absent from the numerator too.
    expect(countAnswered([pair('c1', 'f1')], [pair('c1', 'f1'), pair('c2', 'f1')])).toBe(1);
  });

  it("does not match a client against another client's form", () => {
    expect(countAnswered([pair('c1', 'f1')], [pair('c1', 'f2'), pair('c2', 'f1')])).toBe(0);
  });

  it('counts nothing when there are no submissions', () => {
    expect(countAnswered([pair('c1', 'f1'), pair('c2', 'f2')], [])).toBe(0);
  });
});
