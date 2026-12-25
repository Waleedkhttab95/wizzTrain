import type { CheckInSchedule } from '@wizzapp/shared';
import { parseIsoDate } from '../common/utils/date.util';
import { periodFor, scheduleOf } from './checkin-period';

const on = (date: string) => parseIsoDate(date);
const weekly = (dueDayOfWeek: number): CheckInSchedule => ({ cadence: 'WEEKLY', dueDayOfWeek });

describe('periodFor — WEEKLY', () => {
  // 2026-12-14 is a Monday, so 2026-12-13 is the Sunday before it.
  describe('a trainer whose week starts Sunday, review due Saturday', () => {
    const period = (today: string) => periodFor(on(today), 7, weekly(6));

    it('files the whole week under its Sunday', () => {
      expect(period('2026-12-13').periodStart).toBe('2026-12-13');
      expect(period('2026-12-16').periodStart).toBe('2026-12-13');
      expect(period('2026-12-19').periodStart).toBe('2026-12-13');
    });

    it('expects it on the Saturday that ends that week', () => {
      expect(period('2026-12-13').dueDate).toBe('2026-12-19');
    });

    it('reads as upcoming before the day, due on it, overdue after', () => {
      expect(period('2026-12-18').status).toBe('UPCOMING');
      expect(period('2026-12-19').status).toBe('DUE');
      // The Sunday after is already the next week, with its own Saturday.
      expect(period('2026-12-20').periodStart).toBe('2026-12-20');
      expect(period('2026-12-20').status).toBe('UPCOMING');
    });
  });

  describe('a due day that is the first day of the week', () => {
    it('is day zero of this week, not day seven of it', () => {
      // Week starts Sunday, and the answers are wanted that same Sunday.
      const period = periodFor(on('2026-12-13'), 7, weekly(7));
      expect(period.periodStart).toBe('2026-12-13');
      expect(period.dueDate).toBe('2026-12-13');
      expect(period.status).toBe('DUE');
    });

    it('is overdue for the rest of that week', () => {
      expect(periodFor(on('2026-12-16'), 7, weekly(7)).status).toBe('OVERDUE');
    });
  });

  describe('the ISO default', () => {
    it('runs Monday to Sunday', () => {
      const period = periodFor(on('2026-12-16'), 1, weekly(7));
      expect(period.periodStart).toBe('2026-12-14');
      expect(period.dueDate).toBe('2026-12-20');
      expect(period.status).toBe('UPCOMING');
    });
  });

  it('never looks back: last week’s miss is not this week’s problem', () => {
    // Saturday the 19th was missed; on Sunday the 20th the client is asked
    // about the new week, not handed the old one.
    expect(periodFor(on('2026-12-20'), 7, weekly(6)).periodStart).toBe('2026-12-20');
  });
});

describe('periodFor — DAILY', () => {
  const period = (today: string) => periodFor(on(today), 7, { cadence: 'DAILY' });

  it('files each day under itself', () => {
    expect(period('2026-12-16').periodStart).toBe('2026-12-16');
    expect(period('2026-12-17').periodStart).toBe('2026-12-17');
  });

  it('is due the moment it opens, and is never late', () => {
    // A daily check-in cannot run late: at midnight it is not overdue, the
    // day is simply over and a new one has opened.
    expect(period('2026-12-16').status).toBe('DUE');
    expect(period('2026-12-16').dueDate).toBe('2026-12-16');
  });

  it('ignores the trainer’s week start — a day is a day', () => {
    expect(periodFor(on('2026-12-16'), 1, { cadence: 'DAILY' })).toEqual(
      periodFor(on('2026-12-16'), 7, { cadence: 'DAILY' }),
    );
  });
});

describe('periodFor — EVERY_N_DAYS', () => {
  const every10: CheckInSchedule = {
    cadence: 'EVERY_N_DAYS',
    intervalDays: 10,
    anchorDate: '2026-12-01',
  };
  const period = (today: string) => periodFor(on(today), 7, every10);

  it('files every day of a cycle under that cycle’s first day', () => {
    expect(period('2026-12-01').periodStart).toBe('2026-12-01');
    expect(period('2026-12-07').periodStart).toBe('2026-12-01');
    expect(period('2026-12-10').periodStart).toBe('2026-12-01');
    // Day eleven opens the second cycle.
    expect(period('2026-12-11').periodStart).toBe('2026-12-11');
    expect(period('2026-12-21').periodStart).toBe('2026-12-21');
  });

  it('is due on the cycle’s last day, so the window is open before it', () => {
    expect(period('2026-12-01').dueDate).toBe('2026-12-10');
    expect(period('2026-12-01').status).toBe('UPCOMING');
    expect(period('2026-12-09').status).toBe('UPCOMING');
    expect(period('2026-12-10').status).toBe('DUE');
  });

  it('never reports overdue: the window closes and the next one opens', () => {
    for (const day of ['2026-12-01', '2026-12-05', '2026-12-10', '2026-12-11', '2027-01-04']) {
      expect(period(day).status).not.toBe('OVERDUE');
    }
  });

  it('holds the first cycle open when the anchor is still in the future', () => {
    const future = periodFor(on('2026-11-20'), 7, every10);
    expect(future.periodStart).toBe('2026-12-01');
    expect(future.status).toBe('UPCOMING');
  });

  it('keeps counting across a month boundary rather than resetting', () => {
    // 2026-12-31 is day 31 from the anchor, so cycle index 3: 2026-12-31.
    expect(period('2026-12-31').periodStart).toBe('2026-12-31');
    expect(period('2027-01-05').periodStart).toBe('2026-12-31');
  });

  it('gives two trainees anchored on different days their own cycles', () => {
    const other: CheckInSchedule = {
      cadence: 'EVERY_N_DAYS',
      intervalDays: 10,
      anchorDate: '2026-12-04',
    };
    expect(periodFor(on('2026-12-16'), 7, every10).periodStart).toBe('2026-12-11');
    expect(periodFor(on('2026-12-16'), 7, other).periodStart).toBe('2026-12-14');
  });
});

describe('periodFor — MONTHLY', () => {
  const onThe15th: CheckInSchedule = { cadence: 'MONTHLY', dueDayOfMonth: 15 };
  const period = (today: string) => periodFor(on(today), 7, onThe15th);

  it('files the whole month under its first day', () => {
    expect(period('2026-12-01').periodStart).toBe('2026-12-01');
    expect(period('2026-12-31').periodStart).toBe('2026-12-01');
    expect(period('2027-01-02').periodStart).toBe('2027-01-01');
  });

  it('expects it on the named day of that month', () => {
    expect(period('2026-12-01').dueDate).toBe('2026-12-15');
    expect(period('2027-02-03').dueDate).toBe('2027-02-15');
  });

  it('reads upcoming, then due, then overdue inside one month', () => {
    expect(period('2026-12-14').status).toBe('UPCOMING');
    expect(period('2026-12-15').status).toBe('DUE');
    expect(period('2026-12-16').status).toBe('OVERDUE');
    // …and resets with the new month.
    expect(period('2027-01-01').status).toBe('UPCOMING');
  });

  it('lands on a real date in February, which is why 28 is the cap', () => {
    const last: CheckInSchedule = { cadence: 'MONTHLY', dueDayOfMonth: 28 };
    expect(periodFor(on('2027-02-10'), 7, last).dueDate).toBe('2027-02-28');
  });
});

describe('scheduleOf', () => {
  const row = {
    cadence: 'WEEKLY' as const,
    dueDayOfWeek: 6,
    intervalDays: null,
    anchorDate: null,
    dueDayOfMonth: null,
  };

  it('reads only the columns its cadence owns', () => {
    // A row left over from a WEEKLY assignment that was switched to MONTHLY
    // still carries dueDayOfWeek; it must be ignored, not blended in.
    expect(scheduleOf({ ...row, cadence: 'MONTHLY', dueDayOfMonth: 3 })).toEqual({
      cadence: 'MONTHLY',
      dueDayOfMonth: 3,
    });
    expect(scheduleOf({ ...row, cadence: 'DAILY' })).toEqual({ cadence: 'DAILY' });
  });

  it('reads an interval with its anchor as a date string', () => {
    expect(
      scheduleOf({
        ...row,
        cadence: 'EVERY_N_DAYS',
        intervalDays: 14,
        anchorDate: on('2026-12-01'),
      }),
    ).toEqual({ cadence: 'EVERY_N_DAYS', intervalDays: 14, anchorDate: '2026-12-01' });
  });

  it('falls back rather than throwing on a row that cannot happen', () => {
    // Only a hand-written UPDATE produces this. One check-in landing on
    // Monday beats the trainer's whole roster failing to load.
    expect(scheduleOf({ ...row, dueDayOfWeek: null })).toEqual({
      cadence: 'WEEKLY',
      dueDayOfWeek: 1,
    });
  });
});
