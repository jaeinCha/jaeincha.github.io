// Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRIVE_STEPS, Localization, randomMap, surface } from './mcl.ts';
import { makeRng } from './random.ts';

test('localization: the drive stays on the map', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = new Localization(randomMap(0.4, makeRng(seed)), 1, 'known', seed);
    while (!run.done) {
      run.advance();
      assert.notEqual(surface(run.map, run.robot.x, run.robot.y), -1, `seed ${seed}`);
    }
    assert.equal(run.step, DRIVE_STEPS);
  }
});

test('localization: a varied map keeps the estimate tighter than a blank one', () => {
  const average = (rock: number) => {
    let sum = 0;
    for (let seed = 1; seed <= 15; seed++) {
      const run = new Localization(randomMap(rock, makeRng(seed)), 1000, 'known', seed);
      while (!run.done) run.advance();
      sum += run.averageDistance();
    }
    return sum / 15;
  };
  const varied = average(0.45);
  const blank = average(0);
  assert.ok(varied < 0.7 * blank, `varied ${varied}, blank ${blank}`);
});
