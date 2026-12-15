import type { WorkoutProgramView } from '@wizzapp/shared';
import { describe, expect, it } from 'vitest';
import { workoutHistory } from './workoutHistory';

const at = (day: string, hour = 12) => new Date(`${day}T${hour}:00:00`).toISOString();

type Log = [completedAt: string, weight: number | null];

function program(day: string, exercises: Record<string, Log[]>): WorkoutProgramView {
  return {
    days: [
      {
        dayLabel: day,
        exercises: Object.entries(exercises).map(([name, logs]) => ({
          name,
          sets: 4,
          reps: '8-10',
          logs: logs.map(([completedAt, actualWeightKg]) => ({
            id: completedAt,
            completedAt,
            actualWeightKg,
            actualReps: '10/9/8',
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
