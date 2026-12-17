import type { WorkoutProgramView } from '@wizzapp/shared';
import { describe, expect, it } from 'vitest';
import { workoutHistory } from './workoutHistory';

const at = (day: string, hour = 12) => new Date(`${day}T${hour}:00:00`).toISOString();

type Log = [completedAt: string, weight: number | null, setNumber?: number, reps?: number | null];

function program(day: string, exercises: Record<string, Log[]>): WorkoutProgramView {
  return {
    days: [
      {
        dayLabel: day,
        exercises: Object.entries(exercises).map(([name, logs]) => ({
          name,
          sets: 4,
          reps: '8-10',
          logs: logs.map(([completedAt, actualWeightKg, setNumber = 1, reps = 10], i) => ({
            id: `${completedAt}-${i}`,
            completedAt,
            setNumber,
            actualWeightKg,
            actualReps: reps,
          })),
        })),
      },
    ],
  } as unknown as WorkoutProgramView;
}

describe('workoutHistory', () => {
  it('groups logs into sessions, newest first', () => {
    const sessions = workoutHistory([
      program('دفع', {
        بنش: [
          [at('2026-12-14'), 60],
          [at('2026-12-10'), 57.5],
        ],
        أكتاف: [[at('2026-12-14', 13), 20]],
      }),
    ]);

    expect(sessions.map((s) => s.date)).toEqual(['2026-12-14', '2026-12-10']);
    expect(sessions[0].dayLabels).toEqual(['دفع']);
    expect(sessions[0].entries.map((e) => e.exercise)).toEqual(['بنش', 'أكتاف']);
  });

  it('measures progress across programmes by exercise name', () => {
    const sessions = workoutHistory([
      program('جديد', { 'Bench ': [[at('2026-12-14'), 62.5]] }),
      program('قديم', { bench: [[at('2026-11-01'), 60]] }),
    ]);

    expect(sessions[0].entries[0].deltaKg).toBe(2.5);
    expect(sessions[1].entries[0].deltaKg).toBeNull();
  });

  it('looks past a bodyweight entry to the last real weight', () => {
    const [latest, middle] = workoutHistory([
      program('دفع', {
        بنش: [
          [at('2026-12-14'), 55],
          [at('2026-12-12'), null],
          [at('2026-12-10'), 60],
        ],
      }),
    ]);

    expect(middle.entries[0].deltaKg).toBeNull();
    expect(latest.entries[0].deltaKg).toBe(-5);
  });

  it('is empty when nothing was logged', () => {
    expect(workoutHistory([program('دفع', { بنش: [] })])).toEqual([]);
  });
});

describe('a session is grouped by exercise, not by set', () => {
  /**
   * The regression this exists for. A log row is one set, so three sets of
   * bench press used to come through as three separate entries all called
   * "بنش برس" — a trainer scrolling a session saw the same exercise over and
   * over with no sign they belonged together.
   */
  it('puts every set of one exercise into one entry', () => {
    const sessions = workoutHistory([
      program('دفع', {
        'بنش برس': [
          [at('2026-12-15'), 100, 1, 10],
          [at('2026-12-15'), 100, 2, 9],
          [at('2026-12-15'), 100, 3, 8],
        ],
      }),
    ]);

    expect(sessions[0].entries).toHaveLength(1);
    expect(sessions[0].entries[0].sets.map((set) => set.actualReps)).toEqual([10, 9, 8]);
  });

  it('keeps the sets in planned order however they arrive', () => {
    const sessions = workoutHistory([
      program('دفع', {
        'بنش برس': [
          [at('2026-12-15'), 100, 3, 8],
          [at('2026-12-15'), 100, 1, 10],
          [at('2026-12-15'), 100, 2, 9],
        ],
      }),
    ]);

    expect(sessions[0].entries[0].sets.map((set) => set.setNumber)).toEqual([1, 2, 3]);
  });

  it('still separates two different exercises on one date', () => {
    const sessions = workoutHistory([
      program('دفع', {
        'بنش برس': [[at('2026-12-15'), 100, 1, 10]],
        'ضغط كتف': [[at('2026-12-15'), 40, 1, 12]],
      }),
    ]);

    expect(sessions[0].entries.map((entry) => entry.exercise)).toEqual(['بنش برس', 'ضغط كتف']);
  });

  it('separates the same exercise on two dates', () => {
    const sessions = workoutHistory([
      program('دفع', {
        'بنش برس': [
          [at('2026-12-15'), 100, 1, 10],
          [at('2026-12-16'), 100, 1, 10],
        ],
      }),
    ]);

    expect(sessions).toHaveLength(2);
  });

  /**
   * Progress is read off the top set. Comparing the first set would make the
   * bench "go up" merely because a warm-up was left out this week.
   */
  it('measures progress on the heaviest set, not the first', () => {
    const sessions = workoutHistory([
      program('دفع', {
        'بنش برس': [
          [at('2026-12-08'), 60, 1, 10],
          [at('2026-12-08'), 100, 2, 5],
          // A week later, no warm-up written down — the top set is the same.
          [at('2026-12-15'), 100, 1, 5],
        ],
      }),
    ]);

    expect(sessions[0].entries[0].deltaKg).toBe(0);
  });
});
