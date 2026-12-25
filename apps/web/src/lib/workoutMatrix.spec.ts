import { describe, expect, it } from 'vitest';
import { WEEK_START_DAY, createWeekMath, type WorkoutProgramView } from '@wizzapp/shared';
import { workoutMatrix } from './workoutMatrix';

const weeks = createWeekMath(WEEK_START_DAY);

let logId = 0;
const set = (setNumber: number, weight: number | null, reps: number | null, date: string) => ({
  id: `log-${(logId += 1)}`,
  setNumber,
  actualWeightKg: weight,
  actualReps: reps,
  completedAt: `${date}T18:00:00.000Z`,
});

/** One programme, one day, with whatever exercises and logs a test needs. */
const program = (
  dayLabel: string,
  exercises: { name: string; sets?: number; reps?: string; logs: ReturnType<typeof set>[] }[],
): WorkoutProgramView =>
  ({
    days: [
      {
        dayLabel,
        exercises: exercises.map((e) => ({
          name: e.name,
          sets: e.sets ?? 3,
          reps: e.reps ?? '6-10',
          logs: e.logs,
        })),
      },
    ],
  }) as unknown as WorkoutProgramView;

describe('workoutMatrix', () => {
  it('turns sessions into a row per exercise and a column per week', () => {
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          {
            name: 'بنش برس',
            logs: [
              ...[1, 2, 3].map((n) => set(n, 60, 10, '2026-12-01')),
              ...[1, 2, 3].map((n) => set(n, 65, 9, '2026-12-08')),
            ],
          },
        ]),
      ],
      weeks,
    );

    expect(m.weeks).toHaveLength(2);
    expect(m.blocks).toHaveLength(1);
    expect(m.blocks[0].dayLabel).toBe('تمرين#1');

    const row = m.blocks[0].rows[0];
    expect(row.exercise).toBe('بنش برس');
    expect(row.cells.map((c) => c?.weightKg)).toEqual([60, 65]);
    expect(row.cells[1]?.reps).toEqual([9, 9, 9]);
  });

  it('reads the week columns oldest first, so a row reads as progress', () => {
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          {
            name: 'سكوات',
            logs: [set(1, 100, 5, '2026-12-08'), set(1, 80, 5, '2026-12-01')],
          },
        ]),
      ],
      weeks,
    );
    expect(m.blocks[0].rows[0].cells.map((c) => c?.weightKg)).toEqual([80, 100]);
  });

  it('gives a skipped week its own empty column instead of closing the gap', () => {
    // Without the empty column, a fortnight between sessions reads as a week
    // of standing still — the trainer would be judging a plan on a gap that
    // is not there.
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          {
            name: 'سكوات',
            logs: [set(1, 80, 5, '2026-12-01'), set(1, 100, 5, '2026-12-15')],
          },
        ]),
      ],
      weeks,
    );
    expect(m.weeks).toHaveLength(3);
    expect(m.blocks[0].rows[0].cells.map((c) => c?.weightKg ?? null)).toEqual([80, null, 100]);
  });

  it('takes the heaviest set as the week’s working weight, not the first', () => {
    // A warm-up written down must not become the week's number.
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          { name: 'سكوات', logs: [set(1, 40, 10, '2026-12-01'), set(2, 90, 5, '2026-12-01')] },
        ]),
      ],
      weeks,
    );
    expect(m.blocks[0].rows[0].cells[0]?.weightKg).toBe(90);
  });

  it('follows an exercise across programmes, so a new block keeps its history', () => {
    const m = workoutMatrix(
      [
        program('تمرين#1', [{ name: 'بنش برس', logs: [set(1, 60, 10, '2026-12-01')] }]),
        program('تمرين#1', [{ name: 'بنش برس', logs: [set(1, 70, 10, '2026-12-08')] }]),
      ],
      weeks,
    );
    expect(m.blocks).toHaveLength(1);
    expect(m.blocks[0].rows).toHaveLength(1);
    expect(m.blocks[0].rows[0].cells[1]?.deltaKg).toBe(10);
  });

  it('measures the change from the last week with a weight, not the column before', () => {
    // A missed week is a gap, not a reset: +10 is still +10 across it.
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          {
            name: 'بنش برس',
            logs: [set(1, 60, 10, '2026-12-01'), set(1, 70, 10, '2026-12-15')],
          },
        ]),
      ],
      weeks,
    );
    const cells = m.blocks[0].rows[0].cells;
    expect(cells[1]).toBeNull();
    expect(cells[2]?.deltaKg).toBe(10);
  });

  it('leaves a week the exercise was not trained empty rather than repeating the last one', () => {
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          { name: 'بنش برس', logs: [set(1, 60, 10, '2026-12-01')] },
          { name: 'سكوات', logs: [set(1, 100, 5, '2026-12-08')] },
        ]),
      ],
      weeks,
    );
    const bench = m.blocks[0].rows.find((r) => r.exercise === 'بنش برس')!;
    expect(bench.cells.map((c) => c?.weightKg ?? null)).toEqual([60, null]);
  });

  it('keeps a bodyweight exercise as a row, with reps and no weight', () => {
    const m = workoutMatrix(
      [program('تمرين#1', [{ name: 'عقلة', logs: [set(1, null, 12, '2026-12-01')] }])],
      weeks,
    );
    const cell = m.blocks[0].rows[0].cells[0];
    expect(cell?.weightKg).toBeNull();
    expect(cell?.reps).toEqual([12]);
    expect(cell?.deltaKg).toBeNull();
  });

  it('shows the latest session of a repeated week, and says it repeated', () => {
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          {
            name: 'بنش برس',
            logs: [set(1, 60, 10, '2026-12-01'), set(1, 65, 8, '2026-12-02')],
          },
        ]),
      ],
      weeks,
    );
    const cell = m.blocks[0].rows[0].cells[0];
    expect(cell?.weightKg).toBe(65);
    expect(cell?.repeated).toBe(true);
  });

  it('gives each programme day its own table', () => {
    const m = workoutMatrix(
      [
        program('تمرين#1', [{ name: 'بنش برس', logs: [set(1, 60, 10, '2026-12-01')] }]),
        program('تمرين#2', [{ name: 'سكوات', logs: [set(1, 100, 5, '2026-12-01')] }]),
      ],
      weeks,
    );
    expect(m.blocks.map((b) => b.dayLabel).sort()).toEqual(['تمرين#1', 'تمرين#2']);
  });

  it('caps the columns at the most recent weeks and counts what it hid', () => {
    // A week apart each, so these really are six weeks.
    const dates = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'];
    const logs = dates.map((date, i) => set(1, 60 + i, 10, date));
    const m = workoutMatrix([program('تمرين#1', [{ name: 'بنش برس', logs }])], weeks, 2);
    expect(m.weeks).toHaveLength(2);
    expect(m.hiddenWeeks).toBeGreaterThan(0);
    // The newest weeks are the ones kept.
    const kept = m.blocks[0].rows[0].cells.map((c) => c?.weightKg);
    expect(kept.at(-1)).toBe(65);
  });

  it('still reports the step into the oldest visible column', () => {
    // The week before it is off the left edge, but the trainer still needs to
    // know the weight moved to get there.
    const m = workoutMatrix(
      [
        program('تمرين#1', [
          {
            name: 'بنش برس',
            logs: [set(1, 60, 10, '2026-12-01'), set(1, 70, 10, '2026-12-08')],
          },
        ]),
      ],
      weeks,
      1,
    );
    expect(m.weeks).toHaveLength(1);
    expect(m.blocks[0].rows[0].cells[0]?.deltaKg).toBe(10);
  });

  it('is empty, not broken, when nothing has been logged', () => {
    const m = workoutMatrix([program('تمرين#1', [{ name: 'بنش برس', logs: [] }])], weeks);
    expect(m.blocks).toEqual([]);
    expect(m.weeks).toEqual([]);
  });
});
