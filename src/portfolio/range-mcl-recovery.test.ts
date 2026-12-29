// Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RangeLocalization } from './range-mcl.ts';

const SEEDS = 12;
const run = (f: RangeLocalization, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) f.advance();
};

test('range MCL: random particles help it recover from a kidnapping', () => {
  const recovered = (recovery: boolean) => {
    let count = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const f = new RangeLocalization(1000, seed, recovery);
      run(f, 60);
      f.kidnap(15.5, 2.5);
      run(f, 60);
      if (f.error() < 0.5) count++;
    }
    return count;
  };
  const withRandom = recovered(true);
  const without = recovered(false);
  assert.ok(withRandom >= SEEDS - 3 && withRandom > without + 3, `with ${withRandom}, without ${without}`);
});
