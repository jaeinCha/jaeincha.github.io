// Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castRay, RangeLocalization, resample, WALLS } from './range-mcl.ts';
import { makeRng } from './random.ts';

const SEEDS = 12;
const run = (f: RangeLocalization, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) f.advance();
};

test('range MCL: rays stop at walls and pass through doors', () => {
  assert.equal(castRay(1, 6, Math.PI), 1);
  assert.ok(Math.abs(castRay(1, 6, Math.PI / 2) - 1) < 1e-9);
  assert.ok(Math.abs(castRay(2.5, 6, Math.PI / 2) - 6) < 1e-9);
});

test('range MCL: resampling keeps particles in proportion to their weights', () => {
  const p = [0.1, 0.2, 0.7].map((w, x) => ({ x, y: 0, theta: 0, w }));
  const many = Array.from({ length: 1000 }, (_, i) => ({ ...p[i % 3] }));
  const out = resample(many, makeRng(1));
  assert.equal(out.length, 1000);
  assert.ok(Math.abs(out.filter((q) => q.x === 2).length - 700) <= 3);
});

test('range MCL: the robot never drives through a wall', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const f = new RangeLocalization(1, seed);
    for (let i = 0; i < 1800; i++) {
      const { x, y } = f.robot;
      f.advance();
      for (const [x1, y1, x2, y2] of WALLS) {
        const crossed = x1 === x2
          ? (x - x1) * (f.robot.x - x1) < 0 && y > Math.min(y1, y2) && y < Math.max(y1, y2)
          : (y - y1) * (f.robot.y - y1) < 0 && x > Math.min(x1, x2) && x < Math.max(x1, x2);
        assert.ok(!crossed, `seed ${seed}, step ${i}`);
      }
    }
  }
});

test('range MCL: finds the robot from scratch', () => {
  let found = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const f = new RangeLocalization(1000, seed);
    run(f, 60);
    if (f.error() < 0.5) found++;
  }
  assert.ok(found >= SEEDS - 1, `${found}/${SEEDS}`);
});
