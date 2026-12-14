import { createWeekMath, WEEK_START_DAY } from '@wizzapp/shared';
import {
  formatWeekId,
  parseIsoDate,
  parseWeekId,
  previousWeek,
  toIsoDate,
  weekNumberOf,
  weekRangeOf,
  weekYearOf,
} from './date.util';

describe('date.util', () => {
  describe('parseIsoDate', () => {
    it('parses a date at UTC midnight', () => {
      expect(parseIsoDate('2026-08-29').toISOString()).toBe('2026-08-29T00:00:00.000Z');
    });

    it.each(['29-08-2026', '2026-8-29', '2026-08-29T10:00:00Z', 'today', ''])(
      'rejects %p',
      (value) => {
        expect(() => parseIsoDate(value)).toThrow(RangeError);
      },
    );

    it('rejects a well-formed but impossible date', () => {
      expect(() => parseIsoDate('2026-02-31')).toThrow(RangeError);
    });
  });

  describe('ISO week numbering', () => {
    // ISO-8601: week 1 is the week containing the first Thursday of the year.
    it.each([
      // [date, expected week-year, expected week number]
      ['2026-01-01', 2026, 1], // Thursday — already week 1 of its own year
      ['2025-12-29', 2026, 1], // Monday of the week containing 2026-01-01
      ['2024-12-30', 2025, 1], // Monday belonging to the next week-year
      ['2021-01-01', 2020, 53], // Friday still inside 2020's 53rd week
      ['2026-08-29', 2026, 35],
    ])('places %s in %i-W%i', (date, year, week) => {
      const parsed = parseIsoDate(date);
      expect(weekYearOf(parsed)).toBe(year);
      expect(weekNumberOf(parsed)).toBe(week);
    });

    it('round-trips a week identifier through parse and format', () => {
      const range = parseWeekId('2026-W35');
      expect(formatWeekId(range.start)).toBe('2026-W35');
    });
  });

  describe('parseWeekId', () => {
    it('returns a Monday-to-Sunday range', () => {
      const range = parseWeekId('2026-W35');

      expect(toIsoDate(range.start)).toBe('2026-08-24'); // Monday
      expect(toIsoDate(range.end)).toBe('2026-08-30'); // Sunday
      expect(toIsoDate(range.endExclusive)).toBe('2026-08-31'); // next Monday
      expect(range.start.getUTCDay()).toBe(1);
    });

    it('accepts the identifier without the W separator', () => {
      expect(parseWeekId('2026-35').week).toBe('2026-W35');
    });

    // A year has 53 ISO weeks when it starts on a Thursday, or is a leap year
    // starting on a Wednesday. 2020 and 2026 qualify; 2025 does not.
    it.each(['2020-W53', '2026-W53'])('accepts %s — those years have 53 weeks', (week) => {
      expect(parseWeekId(week).week).toBe(week);
    });

    it('rejects week 53 in a year that has only 52', () => {
      expect(() => parseWeekId('2025-W53')).toThrow(RangeError);
    });

    it.each(['2026-W00', '2026-W54', '26-W35', 'W35', 'not-a-week'])('rejects %p', (value) => {
      expect(() => parseWeekId(value)).toThrow(RangeError);
    });
  });

  describe('weekRangeOf / previousWeek', () => {
    it('contains the date it was derived from', () => {
      const range = weekRangeOf(parseIsoDate('2026-08-29'));
      expect(range.week).toBe('2026-W35');
      expect(toIsoDate(range.start)).toBe('2026-08-24');
    });

    it('steps back exactly seven days and abuts the current week', () => {
      const current = parseWeekId('2026-W35');
      const previous = previousWeek(current);

      expect(previous.week).toBe('2026-W34');
      expect(toIsoDate(previous.start)).toBe('2026-08-17');
      expect(previous.endExclusive.getTime()).toBe(current.start.getTime());
    });

    it('crosses a year boundary correctly', () => {
      expect(previousWeek(parseWeekId('2026-W01')).week).toBe('2025-W52');
    });
  });

  // Tech Spec v0.5 §13 leaves the start of the week open, so it has to be
  // genuinely movable rather than ISO with a constant bolted on. These go
  // through `createWeekMath` directly: the constant is compile-time, and a
  // test that mocked it would prove nothing about the real call path.
  describe('WEEK_START_DAY', () => {
    it('ships on Monday, which makes the helpers exactly ISO-8601', () => {
      expect(WEEK_START_DAY).toBe(1);
    });

    it('agrees with the bound exports when built for the shipped value', () => {
      const bound = createWeekMath(WEEK_START_DAY);
      const date = parseIsoDate('2026-08-29');

      expect(bound.formatWeekId(date)).toBe(formatWeekId(date));
      expect(bound.weekRangeOf(date).start.getTime()).toBe(weekRangeOf(date).start.getTime());
      expect(bound.weekYearOf(date)).toBe(weekYearOf(date));
      expect(bound.weekNumberOf(date)).toBe(weekNumberOf(date));
    });

    describe.each([
      // [startDay, label, a date, the first day of its week]
      [6, 'Saturday', '2026-08-29', '2026-08-29'], // the date is itself a Saturday
      [6, 'Saturday', '2026-08-28', '2026-08-22'], // Friday closes the week before
      [7, 'Sunday', '2026-08-29', '2026-08-23'],
      [1, 'Monday', '2026-08-29', '2026-08-24'],
    ])('starting on %i (%s)', (startDay, _label, date, expectedStart) => {
      const math = createWeekMath(startDay as 1 | 6 | 7);

      it(`puts ${date} in the week beginning ${expectedStart}`, () => {
        expect(toIsoDate(math.startOfWeek(parseIsoDate(date)))).toBe(expectedStart);
      });

      it('spans exactly seven days, inclusive end included', () => {
        const range = math.weekRangeOf(parseIsoDate(date));

        expect(toIsoDate(range.start)).toBe(expectedStart);
        expect(range.endExclusive.getTime() - range.start.getTime()).toBe(7 * 86_400_000);
        expect(range.end.getTime() - range.start.getTime()).toBe(6 * 86_400_000);
      });

      it('round-trips its own identifiers', () => {
        const id = math.formatWeekId(parseIsoDate(date));
        expect(math.parseWeekId(id).week).toBe(id);
      });

      it('steps back a week without drifting', () => {
        const current = math.weekRangeOf(parseIsoDate(date));
        const earlier = math.previousWeek(current);
        expect(earlier.endExclusive.getTime()).toBe(current.start.getTime());
        expect(math.shiftWeekId(current.week, -1)).toBe(earlier.week);
      });
    });
  });
});
