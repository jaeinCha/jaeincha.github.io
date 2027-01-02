/** Turning a part off should make things worse in the way the post says. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { run } from './run-task.ts';

test('without the dynamics model, tracking is much worse', () => {
  assert.ok(run({ modelBased: false }, 30).track > 0.08);
});

test('without wall markers, the position estimate drifts', () => {
  assert.ok(run({ useMarkers: false }, 60).located > 0.02);
});

test('without the camera, the robot misses boxes that are out of line', () => {
  const r = run({ useCamera: false }, 120);
  assert.ok(r.delivered < 4 || r.misses > 0, `delivered ${r.delivered}, missed ${r.misses}`);
});
