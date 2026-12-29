// Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failureStats, simulateFire, steady } from './fire.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);

test('fire: steady flux fails at the time in the paper (12.39 min)', () => {
  near(steady().failure / 60, 12.39, 0.02, 'deterministic failure time');
});

// Table I of the term paper: tau (s), std (min), 5th percentile (min), P(t_f <= t_det).
for (const [tau, std, p05, before] of [
  [1, 0.12, 12.19, 0.509],
  [30, 0.66, 11.39, 0.499],
  [300, 1.78, 10.31, 0.497],
  [3600, 2.61, 9.96, 0.498],
]) {
  test(`fire: matches Table I at tau = ${tau} s`, () => {
    const { failures } = simulateFire(1400, tau, 4000, 590, 0);
    const s = failureStats(failures);
    const det = steady().failure;
    near(s.std / 60, std, 0.05 * std + 0.01, 'std');
    near(s.p05 / 60, p05, 0.12, '5th percentile');
    near(failures.filter((t) => t <= det).length / failures.length, before, 0.035, 'share failing early');
  });
}
