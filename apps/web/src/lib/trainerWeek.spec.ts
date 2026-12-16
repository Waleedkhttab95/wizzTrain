import { describe, expect, it } from 'vitest';
import { stepWeek, weekBounds, weekIdOf, weekMathFor } from './trainerWeek';

describe('weekMathFor', () => {
  it('falls back to the ISO default when the setting could not be read', () => {
    expect(weekIdOf(weekMathFor(undefined), '2026-12-16')).toBe(
      weekIdOf(weekMathFor(1), '2026-12-16'),
    );
  });
});

describe('the identifier depends on whose calendar it is', () => {
  /**
   * The regression. Wednesday 16 December 2026 is ISO week 51 — that week
   * began Monday the 14th — but week 50 for a trainer whose week starts on
   * Sunday, which ran the 13th to the 19th.
   *
   * The screen used to compute the ISO answer and send it to a server that
   * resolved it on the trainer's calendar, so the trainer was shown 20–26
   * December: a week that had not happened yet, with empty figures and every
   * check-in reading as not submitted.
   */
  it('gives a different week for the same day', () => {
    expect(weekIdOf(weekMathFor(1), '2026-12-16')).toBe('2026-W51');
    expect(weekIdOf(weekMathFor(7), '2026-12-16')).toBe('2026-W50');
  });

  it('resolves each identifier to a week that contains the day', () => {
    for (const startDay of [1, 2, 3, 4, 5, 6, 7] as const) {
      const weeks = weekMathFor(startDay);
      const { start, end } = weekBounds(weeks, weekIdOf(weeks, '2026-12-16'));

      expect(start <= '2026-12-16').toBe(true);
      expect(end >= '2026-12-16').toBe(true);
    }
  });

  it('begins each week on the day the trainer chose', () => {
    for (const startDay of [1, 2, 3, 4, 5, 6, 7] as const) {
      const weeks = weekMathFor(startDay);
      const { start } = weekBounds(weeks, weekIdOf(weeks, '2026-12-16'));
      const isoDayOfWeek = ((new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

      expect(isoDayOfWeek).toBe(startDay);
    }
  });

  it('spans exactly seven days whoever the trainer is', () => {
    for (const startDay of [1, 7] as const) {
      const weeks = weekMathFor(startDay);
      const { start, end } = weekBounds(weeks, weekIdOf(weeks, '2026-12-16'));
      const days =
        (new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) /
        86_400_000;

      expect(days).toBe(6);
    }
  });
});

describe('stepWeek', () => {
  it('walks a Sunday calendar one week at a time', () => {
    const weeks = weekMathFor(7);

    expect(stepWeek(weeks, '2026-W50', -1)).toBe('2026-W49');
    expect(weekBounds(weeks, '2026-W49').start).toBe('2026-12-06');
    expect(weekBounds(weeks, '2026-W50').start).toBe('2026-12-13');
  });

  it('crosses a year boundary', () => {
    expect(stepWeek(weekMathFor(1), '2026-W01', -1)).toBe('2025-W52');
  });

  it('round-trips', () => {
    const weeks = weekMathFor(7);
    expect(stepWeek(weeks, stepWeek(weeks, '2026-W20', 6), -6)).toBe('2026-W20');
  });

  it('stays put rather than throwing on a week that does not exist', () => {
    expect(stepWeek(weekMathFor(1), '2020-W53', 1)).not.toThrow;
    expect(typeof stepWeek(weekMathFor(1), '2020-W53', 1)).toBe('string');
  });
});
