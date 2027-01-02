/** What the robot senses about boxes, and what it does when things go wrong. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { History, WINDOW } from './console.ts';
import { suctionLoad } from './gripper.ts';
import { mj, run } from './run-task.ts';
import { Warehouse } from './warehouse.ts';

test('the camera finds every box, and weighing gives the right weight', () => {
  for (const seed of [1, 2, 3]) {
    const w = new Warehouse(mj, {}, seed);
    const history = new History();
    while (!w.detections.length) w.step();
    assert.equal(w.detections.length, 6);
    for (const d of w.detections) {
      const error = Math.min(...w.boxes.map((_, i) => Math.hypot(...w.boxPosition(i).map((v, k) => v - d.center[k]))));
      assert.ok(error < 0.035, `center off by ${error}`);
    }
    while (w.phase !== 'Carry' && w.time < 30) {
      w.step();
      history.add(w);
    }
    assert.ok(Math.abs(w.payload - w.boxes[w.held].mass) < 0.5, `weighed ${w.payload}, really ${w.boxes[w.held].mass}`);
    assert.deepEqual(history.phases().map((p) => p.phase), ['Drive', 'Reach', 'Grab']);
    w.delete();
  }
});

test('the plots keep only the last minute', () => {
  const w = new Warehouse(mj);
  const history = new History();
  while (w.time < WINDOW + 5) {
    w.step();
    history.add(w);
  }
  assert.ok(w.time - history.points[0].time <= WINDOW + 1e-6);
  assert.ok(history.points.length > WINDOW * 9);
  w.delete();
});

test('a dropped box gets cleared, and the robot carries on', () => {
  const r = run({ weighBoxes: false }, 130, (w) => w.boxes.forEach((b, i) => { if (i % 2) b.seal = 0.15; }));
  assert.ok(r.dropped > 0);
  assert.ok(r.assisted >= r.dropped);
  assert.ok(r.delivered > 0);
});

test('a box too heavy for its seal is put back instead of dropped', () => {
  const r = run({}, 60, (w) => w.boxes.forEach((b) => (b.seal = suctionLoad([0, 0, 9.81 * b.mass], b.half[0], 1) / 0.9)));
  assert.equal(r.dropped, 0);
  assert.ok(r.log.some((e) => e.text.includes('too heavy')));
  assert.ok(!r.log.some((e) => e.text.includes('No grip')));
});
