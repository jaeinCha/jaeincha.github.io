/** Line fits for the least squares note: all at once, and one point at a time. */
export type Point = [x: number, y: number];
export interface Line { slope: number; intercept: number }

// [region batch]
/** Solves the normal equations AᵀA θ = Aᵀb for a line. Null if there's no unique fit. */
export function fitLine(points: Point[]): Line | null {
  let xx = 0, x1 = 0, xy = 0, y1 = 0;
  for (const [x, y] of points) {
    xx += x * x;
    x1 += x;
    xy += x * y;
    y1 += y;
  }
  const n = points.length;
  const det = xx * n - x1 * x1;
  if (Math.abs(det) < 1e-9) return null; // the columns of A are dependent
  return { slope: (n * xy - x1 * y1) / det, intercept: (xx * y1 - x1 * xy) / det };
}
// [endregion]

export const residuals = (points: Point[], line: Line) => points.map(([x, y]) => y - (line.slope * x + line.intercept));
export const squaredError = (points: Point[], line: Line) => residuals(points, line).reduce((s, r) => s + r * r, 0);
