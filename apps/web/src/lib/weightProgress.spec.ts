import { describe, expect, it } from 'vitest';
import { movedTowardGoal } from './weightProgress';

describe('movedTowardGoal', () => {
  it('praises a loss for someone cutting and a gain for someone building', () => {
    expect(movedTowardGoal(90, 88, 80)).toBe(true);
    expect(movedTowardGoal(70, 72, 78)).toBe(true);
  });

  it('flags a move away from the goal, including overshooting it', () => {
    expect(movedTowardGoal(90, 91, 80)).toBe(false);
    expect(movedTowardGoal(78, 74, 78)).toBe(false);
  });

  it('makes no judgement without a goal, a comparison or a change', () => {
    expect(movedTowardGoal(90, 88, null)).toBeNull();
    expect(movedTowardGoal(null, 88, 80)).toBeNull();
    expect(movedTowardGoal(88, 88, 80)).toBeNull();
  });
});
