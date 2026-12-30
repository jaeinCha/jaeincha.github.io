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
