import type { WorkoutProgramView } from '@wizzapp/shared';
import { describe, expect, it } from 'vitest';
import { doneToday, finishedFor, suggestedDay } from './workoutDay';

/** Each day is a list of exercises; each exercise a list of log timestamps. */
function program(days: Record<string, string[][]>): WorkoutProgramView {
  return {
    id: 'p1',
    days: Object.entries(days).map(([label, exercises], index) => ({
      id: label,
      dayLabel: label,
      orderIndex: index,
      exercises: exercises.map((logs, i) => ({
        id: `${label}-${i}`,
        logs: logs.map((completedAt) => ({ id: completedAt, completedAt })),
      })),
    })),
  } as unknown as WorkoutProgramView;
}

// Midday local time, so the calendar date holds in any timezone.
const at = (day: string, hour = 12) => new Date(`${day}T${hour}:00:00`).toISOString();
const TODAY = '2026-12-15';

describe('suggestedDay', () => {
  it('starts at the first day when nothing was ever logged', () => {
    expect(suggestedDay(program({ push: [[]], pull: [[]] }), TODAY)?.id).toBe('push');
  });

  it('stays on a session that is only partly logged', () => {
    const p = program({ push: [[at(TODAY)], []], pull: [[]] });
    expect(suggestedDay(p, TODAY)?.id).toBe('push');
    expect(doneToday(p.days[0], TODAY)).toBe(1);
  });

  it('stays on a session finished today', () => {
    expect(suggestedDay(program({ push: [[at(TODAY)]], pull: [[]] }), TODAY)?.id).toBe('push');
  });

  it('moves on the next day, wrapping at the end', () => {
    expect(suggestedDay(program({ push: [[at('2026-12-14')]], pull: [[]] }), TODAY)?.id).toBe(
      'pull',
    );
    expect(suggestedDay(program({ push: [[]], pull: [[at('2026-12-14')]] }), TODAY)?.id).toBe(
      'push',
    );
  });

  it('follows the most recent session, not the order of the days', () => {
    const p = program({ push: [[at('2026-12-13')]], pull: [[at('2026-12-10')]], legs: [[]] });
    expect(suggestedDay(p, TODAY)?.id).toBe('pull');
  });

  it('has nothing to suggest for an empty programme', () => {
    expect(suggestedDay(program({}), TODAY)).toBeNull();
  });
});

describe('finishedFor', () => {
  const session = (dayId: string) => ({
    dayId,
    finishedAt: at('2026-12-16'),
    logged: 2,
    planned: 4,
  });

  function withSession(dayId: string | null): WorkoutProgramView {
    const base = program({ دفع: [[]], سحب: [[]] });
    return { ...base, finishedToday: dayId === null ? null : session(dayId) };
  }

  it('returns the session on the day it belongs to', () => {
    expect(finishedFor(withSession('دفع'), 'دفع')).toMatchObject({ dayId: 'دفع', logged: 2 });
  });

  /**
   * The regression this guards. The client can page between days while one is
   * finished; without the check the completion card follows them, telling
   * someone looking at Thursday they have finished it.
   */
  it('does not follow the client onto another day', () => {
    expect(finishedFor(withSession('دفع'), 'سحب')).toBeNull();
  });

  it('is null when nothing has been finished today', () => {
    expect(finishedFor(withSession(null), 'دفع')).toBeNull();
  });

  it('keeps a partial session partial', () => {
    const finished = finishedFor(withSession('دفع'), 'دفع');
    expect(finished && finished.logged < finished.planned).toBe(true);
  });
});
