import { describe, expect, it } from 'vitest';
import { parseWeight } from './workoutEntry';

describe('parseWeight', () => {
  it.each([
    ['', null],
    ['60', 60],
    ['62.5', 62.5],
    ['٦٢٫٥', 62.5],
    ['62,5', 62.5],
  ])('reads %j as %j', (raw, kg) => expect(parseWeight(raw)).toEqual({ ok: true, kg }));

  it.each(['abc', '-5', '60kg', '1001'])('refuses %j', (raw) =>
    expect(parseWeight(raw).ok).toBe(false),
  );
});
