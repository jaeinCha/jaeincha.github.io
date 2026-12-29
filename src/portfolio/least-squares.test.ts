// Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitLine, residuals, squaredError, type Point } from './least-squares.ts';

const points: Point[] = [[0, 1.2], [1, 2.7], [2, 5.4], [4, 8.8], [5, 11.6]];

test('least squares: residuals are orthogonal to the columns of A', () => {
  const r = residuals(points, fitLine(points)!);
  assert.ok(Math.abs(r.reduce((s, v) => s + v, 0)) < 1e-9);
  assert.ok(Math.abs(r.reduce((s, v, i) => s + v * points[i][0], 0)) < 1e-9);
});

test('least squares: any nearby line fits worse', () => {
  const best = fitLine(points)!;
  for (const [ds, di] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]])
    assert.ok(squaredError(points, { slope: best.slope + ds, intercept: best.intercept + di }) > squaredError(points, best));
});

test('least squares: no unique line when every x is the same', () => {
  assert.equal(fitLine([[2, 1], [2, 3]]), null);
});
