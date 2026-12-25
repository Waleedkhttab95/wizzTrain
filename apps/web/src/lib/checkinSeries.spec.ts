import { describe, expect, it } from 'vitest';
import type { CheckInSeriesView } from '@wizzapp/shared';
import { geometryOf } from './checkinSeries';

const series = (values: number[]): CheckInSeriesView => ({
  questionId: 'q-1',
  prompt: 'مقاس الخصر',
  unit: 'سم',
  points: values.map((value, index) => ({
    periodStart: `2026-12-${String(index + 1).padStart(2, '0')}`,
    value,
  })),
});

describe('geometryOf', () => {
  it('draws nothing for a question nobody has answered', () => {
    expect(geometryOf(series([]))).toBeNull();
  });

  it('puts a lone reading in the middle rather than against the edge', () => {
    const geometry = geometryOf(series([92]))!;
    expect(geometry.dots).toHaveLength(1);
    expect(geometry.dots[0].x).toBe(geometry.width / 2);
    expect(geometry.dots[0].y).toBe(geometry.height / 2);
  });

  it('reports no change from a single reading', () => {
    expect(geometryOf(series([92]))!.delta).toBeNull();
  });

  it('scales to the series’ own range, not to zero', () => {
    // 92 → 88 is a four-centimetre change. Against a zero baseline it would
    // be a flat line, which says the opposite of what happened.
    const geometry = geometryOf(series([92, 90, 88]))!;
    const ys = geometry.dots.map((dot) => dot.y);
    expect(ys[0]).toBeLessThan(ys[2]); // 92 is the high value, so the high point
    expect(new Set(ys).size).toBe(3);
  });

  it('sits a flat series on the middle instead of an edge', () => {
    // Dividing by a zero range would otherwise pin every point to the top and
    // read as a collapse.
    const geometry = geometryOf(series([80, 80, 80]))!;
    for (const dot of geometry.dots) expect(dot.y).toBe(geometry.height / 2);
    expect(geometry.delta).toBe(0);
  });

  it('reports the change from the first reading to the last', () => {
    expect(geometryOf(series([92, 90, 88]))!.delta).toBe(-4);
    expect(geometryOf(series([80, 83]))!.delta).toBe(3);
  });

  it('rounds a change that floating point would otherwise ruin', () => {
    expect(geometryOf(series([0.3, 0.1]))!.delta).toBe(-0.2);
  });

  it('spreads the points evenly from edge to edge', () => {
    const geometry = geometryOf(series([1, 2, 3]))!;
    expect(geometry.dots[0].x).toBeLessThan(geometry.dots[1].x);
    expect(geometry.dots[1].x).toBeLessThan(geometry.dots[2].x);
    expect(geometry.polyline.split(' ')).toHaveLength(3);
  });
});
