import { parseIsoDate } from '../common/utils/date.util';
import { periodFor } from './checkin-period';

const on = (date: string) => parseIsoDate(date);

describe('periodFor', () => {
  // 2026-12-14 is a Monday, so 2026-12-13 is the Sunday before it.
  describe('a trainer whose week starts Sunday, review due Saturday', () => {
    const period = (today: string) => periodFor(on(today), 7, 6);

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
      const period = periodFor(on('2026-12-13'), 7, 7);
      expect(period.periodStart).toBe('2026-12-13');
      expect(period.dueDate).toBe('2026-12-13');
      expect(period.status).toBe('DUE');
    });

    it('is overdue for the rest of that week', () => {
      expect(periodFor(on('2026-12-16'), 7, 7).status).toBe('OVERDUE');
    });
  });

  describe('the ISO default', () => {
    it('runs Monday to Sunday', () => {
      const period = periodFor(on('2026-12-16'), 1, 7);
      expect(period.periodStart).toBe('2026-12-14');
      expect(period.dueDate).toBe('2026-12-20');
      expect(period.status).toBe('UPCOMING');
    });
  });

  it('never looks back: last week’s miss is not this week’s problem', () => {
    // Saturday the 19th was missed; on Sunday the 20th the client is asked
    // about the new week, not handed the old one.
    expect(periodFor(on('2026-12-20'), 7, 6).periodStart).toBe('2026-12-20');
  });
});
