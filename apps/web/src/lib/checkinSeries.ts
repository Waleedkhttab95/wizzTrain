import type { CheckInSeriesView } from '@wizzapp/shared';

export interface SeriesGeometry {
  /** `points` for a `<polyline>`, in the viewBox below. */
  polyline: string;
  dots: { x: number; y: number; value: number; periodStart: string }[];
  first: number;
  last: number;
  /** Positive means the figure went up; null when there is nothing to compare. */
  delta: number | null;
  width: number;
  height: number;
}

const WIDTH = 320;
const HEIGHT = 64;
const PAD = 8;

/**
 * Lays a numeric question's answers out as a sparkline.
 *
 * Scaled to the **series' own range**, not to zero. A waist that moves from
 * 92 to 88 is a four-centimetre change the trainer needs to see; drawn
 * against a zero baseline it is a flat line, which says the opposite of what
 * happened. The figures either side are printed next to the line precisely
 * because a self-scaled chart has no absolute reading.
 *
 * A single point is a dot rather than a line, and a flat series sits on the
 * middle rather than at the top — dividing by a zero range would otherwise
 * put every point at the same edge and read as a collapse.
 */
export function geometryOf(series: CheckInSeriesView): SeriesGeometry | null {
  const points = series.points;
  if (points.length === 0) return null;

  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;

  const usableW = WIDTH - PAD * 2;
  const usableH = HEIGHT - PAD * 2;

  const dots = points.map((point, index) => ({
    // A lone point sits in the middle rather than at the left edge.
    x: points.length === 1 ? WIDTH / 2 : PAD + (index / (points.length - 1)) * usableW,
    y: range === 0 ? HEIGHT / 2 : PAD + (1 - (point.value - min) / range) * usableH,
    value: point.value,
    periodStart: point.periodStart,
  }));

  return {
    polyline: dots.map((dot) => `${round(dot.x)},${round(dot.y)}`).join(' '),
    dots,
    first: values[0],
    last: values[values.length - 1],
    delta: values.length > 1 ? round(values[values.length - 1] - values[0]) : null,
    width: WIDTH,
    height: HEIGHT,
  };
}

/** Two decimals at most, and no trailing zeros — 88.5, not 88.50. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}
