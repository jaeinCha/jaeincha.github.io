// Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Approach, STANDOFF, sees } from './approach.ts';

const near = (actual: number, expected: number, tolerance: number, what: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} is not within ${tolerance} of ${expected}`);

const walk = (a: Approach, person: (t: number) => { x: number; y: number }, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.05) a.update(person(t), 0.05);
};

test('come here: stops one standoff short, facing the person', () => {
  const a = new Approach({ x: 0, y: 0, theta: 0 });
  a.call();
  walk(a, () => ({ x: 4, y: 1 }), 20);
  assert.equal(a.mode, 'arrived');
  near(Math.hypot(4 - a.robot.x, 1 - a.robot.y), STANDOFF, 0.1, 'distance');
  assert.ok(sees(a.robot, { x: 4, y: 1 }));
});

test('come here: finds someone behind it and someone who moves', () => {
  const a = new Approach({ x: 0, y: 0, theta: 0 });
  a.call();
  const person = (t: number) => (t < 6 ? { x: -4, y: 0 } : { x: -2, y: 4 });
  walk(a, person, 40);
  assert.equal(a.mode, 'arrived');
  near(Math.hypot(-2 - a.robot.x, 4 - a.robot.y), STANDOFF, 0.65, 'distance');
});
