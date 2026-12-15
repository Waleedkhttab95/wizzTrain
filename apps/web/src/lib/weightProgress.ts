/**
 * Did the client move closer to their own goal weight?
 *
 * Not "did they lose weight": for someone building mass a rise is the good
 * news. Null when there is no goal or nothing moved, so the figure is shown
 * without a judgement.
 */
export function movedTowardGoal(
  before: number | null,
  now: number | null,
  goal: number | null,
): boolean | null {
  if (before === null || now === null || goal === null) return null;
  const closer = Math.abs(goal - before) - Math.abs(goal - now);
  return closer === 0 ? null : closer > 0;
}
