import type { ExerciseLogView } from '@wizzapp/shared';
import { describe, expect, it } from 'vitest';
import { carryWeightDown, filledCount, parseRows, rowsFor, type SetRow } from './workoutSets';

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

describe('carryWeightDown', () => {
  it('fills the blank rows below with the weight just typed', () => {
    const next = carryWeightDown([row(1, '80'), row(2), row(3)], 0);
    expect(next.map((r) => r.weight)).toEqual(['80', '80', '80']);
  });

  it('never overwrites a weight the client typed themselves', () => {
    const next = carryWeightDown([row(1, '80'), row(2, '70'), row(3)], 0);
    expect(next.map((r) => r.weight)).toEqual(['80', '70', '80']);
  });

  it('leaves the rows above alone', () => {
    const next = carryWeightDown([row(1), row(2, '90'), row(3)], 1);
    expect(next.map((r) => r.weight)).toEqual(['', '90', '90']);
  });

  it('does nothing when the source row is cleared', () => {
    const rows = [row(1), row(2, '70')];
    expect(carryWeightDown(rows, 0)).toBe(rows);
  });
});

describe('filledCount', () => {
  it('counts rows carrying anything at all', () => {
    expect(filledCount([row(1, '60', '10'), row(2, '', '9'), row(3)])).toBe(2);
  });
});
