/** Runs the whole task in MuJoCo, so it takes a while. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { toolPose } from './kinematics.ts';
import { mj, run } from './run-task.ts';
import { Warehouse } from './warehouse.ts';

test('our kinematics match MuJoCo', () => {
  const w = new Warehouse(mj);
  const site = 3 * w.model.site('tool').id;
  toolPose(w.believed).p.forEach((v, i) => assert.ok(Math.abs(v - w.data.site_xpos[site + i]) < 1e-9));
  w.delete();
});

test('delivers six boxes of different sizes and weights', () => {
  const r = run({}, 260);
  assert.equal(r.delivered, 6);
  assert.equal(r.dropped, 0);
  assert.ok(r.track < 0.04, `tracking error ${r.track}`);
  assert.ok(r.located < 0.01, `mean localization error ${r.located}`);
});
