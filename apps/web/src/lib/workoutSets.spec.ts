import type { ExerciseLogView } from '@wizzapp/shared';
import { describe, expect, it } from 'vitest';
import {
  filledCount,
  parseRows,
  previousSession,
  rowsFor,
  type SetRow,
} from './workoutSets';

const log = (setNumber: number, kg: number | null, reps: number | null): ExerciseLogView => ({
  id: `s${setNumber}`,
  completedAt: '2026-12-17T08:00:00.000Z',
  setNumber,
  actualWeightKg: kg,
  actualReps: reps,
});

const row = (setNumber: number, weight = '', reps = ''): SetRow => ({ setNumber, weight, reps });

describe('rowsFor', () => {
  it('gives one row per planned set', () => {
    expect(rowsFor(3, []).map((r) => r.setNumber)).toEqual([1, 2, 3]);
  });

  it('fills the rows from what was logged', () => {
    expect(rowsFor(3, [log(1, 100, 10), log(2, 100, 9), log(3, 100, 9)])).toEqual([
      { setNumber: 1, weight: '100', reps: '10' },
      { setNumber: 2, weight: '100', reps: '9' },
      { setNumber: 3, weight: '100', reps: '9' },
    ]);
  });

  it('leaves a set that was never logged blank', () => {
    expect(rowsFor(3, [log(1, 60, 12)])[2]).toEqual({ setNumber: 3, weight: '', reps: '' });
  });

  /**
   * Saving replaces the day, so a row that is not on screen is a row that
   * gets deleted. A fourth set the plan did not ask for has to stay visible.
   */
  it('grows past the plan to cover an extra set already recorded', () => {
    expect(rowsFor(2, [log(1, 50, 10), log(2, 50, 10), log(3, 50, 8)])).toHaveLength(3);
  });

  it('never shrinks below one row', () => {
    expect(rowsFor(0, [])).toHaveLength(1);
  });

  it('is capped, so a typo in the plan cannot render thousands of rows', () => {
    expect(rowsFor(9999, [])).toHaveLength(20);
  });

  it('keeps a weight logged without reps', () => {
    expect(rowsFor(1, [log(1, 70, null)])[0]).toEqual({ setNumber: 1, weight: '70', reps: '' });
  });

  it('treats zero as a value, not as blank', () => {
    expect(rowsFor(1, [log(1, 0, 0)])[0]).toEqual({ setNumber: 1, weight: '0', reps: '0' });
  });
});

describe('parseRows', () => {
  it('reads a full grid', () => {
    const parsed = parseRows([row(1, '100', '10'), row(2, '100', '9')]);
    expect(parsed).toEqual({
      ok: true,
      sets: [
        { setNumber: 1, weightKg: 100, reps: 10 },
        { setNumber: 2, weightKg: 100, reps: 9 },
      ],
    });
  });

  it('reads Arabic-Indic digits, which is what an Arabic keyboard gives', () => {
    const parsed = parseRows([row(1, '٦٠', '١٠')]);
    expect(parsed.ok && parsed.sets[0]).toEqual({ setNumber: 1, weightKg: 60, reps: 10 });
  });

  it('keeps a blank row as a pair of nulls for the server to drop', () => {
    const parsed = parseRows([row(1)]);
    expect(parsed.ok && parsed.sets[0]).toEqual({ setNumber: 1, weightKg: null, reps: null });
  });

  it('allows reps without a weight, for bodyweight work', () => {
    const parsed = parseRows([row(1, '', '12')]);
    expect(parsed.ok && parsed.sets[0]).toEqual({ setNumber: 1, weightKg: null, reps: 12 });
  });

  it('names the set that is wrong, not just that something is', () => {
    const parsed = parseRows([row(1, '100', '10'), row(2, 'ثقيل', '9')]);
    expect(parsed).toMatchObject({ ok: false, setNumber: 2, field: 'weight' });
  });

  it('refuses a fractional rep', () => {
    expect(parseRows([row(1, '60', '9.5')])).toMatchObject({ ok: false, field: 'reps' });
  });

  it('refuses the whole grid rather than saving the good rows', () => {
    expect(parseRows([row(1, '60', '10'), row(2, '60', 'كثير')]).ok).toBe(false);
  });
});

describe('filledCount', () => {
  it('counts rows carrying anything at all', () => {
    expect(filledCount([row(1, '60', '10'), row(2, '', '9'), row(3)])).toBe(2);
  });
});

describe('previousSession', () => {
  // Midday UTC, so the local date these resolve to is the calendar date in
  // the string whichever side of UTC the machine running the tests sits on.
  const on = (
    date: string,
    setNumber: number,
    kg: number | null,
    reps: number | null,
  ): ExerciseLogView => ({
    id: `${date}-${setNumber}`,
    completedAt: `${date}T12:00:00.000Z`,
    setNumber,
    actualWeightKg: kg,
    actualReps: reps,
  });

  const TODAY = '2026-12-23';

  it('has nothing to show before the first session', () => {
    expect(previousSession([], TODAY)).toBeNull();
  });

  it("ignores today's own sets — the question is what came before", () => {
    expect(previousSession([on(TODAY, 1, 100, 10)], TODAY)).toBeNull();
  });

  it('picks the most recent earlier date', () => {
    const result = previousSession(
      [on('2026-12-09', 1, 90, 10), on('2026-12-16', 1, 100, 10)],
      TODAY,
    );
    expect(result?.date).toBe('2026-12-16');
    expect(result?.sets.map((s) => s.actualWeightKg)).toEqual([100]);
  });

  it('returns that session\'s sets in planned order, not the order they arrived', () => {
    const result = previousSession(
      [on('2026-12-16', 3, 95, 7), on('2026-12-16', 1, 100, 10), on('2026-12-16', 2, 100, 9)],
      TODAY,
    );
    expect(result?.sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);
  });

  it('skips a date where nothing was written down, and says so with the date', () => {
    // 18th: tapped done, no numbers. 16th: the last numbers that exist.
    const result = previousSession(
      [on('2026-12-18', 1, null, null), on('2026-12-16', 1, 100, 10)],
      TODAY,
    );
    expect(result?.date).toBe('2026-12-16');
    expect(result?.sets[0].actualWeightKg).toBe(100);
  });

  it('keeps a bodyweight set, which has reps but no weight', () => {
    const result = previousSession([on('2026-12-16', 1, null, 12)], TODAY);
    expect(result?.sets).toHaveLength(1);
    expect(result?.sets[0].actualReps).toBe(12);
  });

  it('keeps the blank sets of a session that has numbers elsewhere', () => {
    // The gap is information: set 4 was planned and not done.
    const result = previousSession(
      [on('2026-12-16', 1, 100, 10), on('2026-12-16', 2, null, null)],
      TODAY,
    );
    expect(result?.sets.map((s) => s.setNumber)).toEqual([1, 2]);
  });

  it('never reaches forward to a date after today', () => {
    expect(previousSession([on('2026-12-31', 1, 100, 10)], TODAY)).toBeNull();
  });
});
