import assert from 'node:assert/strict';
import test from 'node:test';
import { makeRng } from '../portfolio/random.ts';
import { BaseEKF } from './ekf.ts';
import { safeAcceleration, suctionLoad } from './gripper.ts';
import { armIK, frames, jacobian, levelPose, poseError, toolPose, transform, wholeBodyVelocity } from './kinematics.ts';
import { ARCH, CONVEYOR, PALLET, RACK, ROOM, TYPICAL } from './model.ts';
import { ArmScene, boxDistance, planBase, rrtConnect, shortcut } from './planning.ts';
import { DOF, JOINTS, TOOL, TUCK } from './robot.ts';
import { Trajectory, optimize, pathLength } from './trajectory.ts';

const Q = [0.4, -0.3, 0.7, 0.5, -1.1, 1.8, -0.4, 0.3, 0.6];
const close = (a: number, b: number, tol: number, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('the Jacobian matches finite differences', () => {
  const fs = frames(Q);
  const J = jacobian(fs, transform(fs[DOF - 1], TOOL));
  const h = 1e-6;
  for (let i = 0; i < DOF; i++) {
    const moved = Q.map((v, k) => v + (k === i ? h : 0));
    poseError(toolPose(Q), toolPose(moved)).forEach((v, r) => close(J[r][i], v / h, 1e-4, `J[${r}][${i}]`));
  }
});

test('arm IK reaches a pose, and says so when it cannot', () => {
  const base = [0, 0, 0];
  const goal = levelPose([1.2, 0.1, 0.8], 0);
  const arm = armIK(base, [0, -1.2, 2, -0.8, 0, 0], goal)!;
  assert.ok(Math.hypot(...poseError(toolPose([...base, ...arm]), goal)) < 1e-3);
  assert.equal(armIK(base, TUCK, levelPose([4, 0, 0.8], 0)), null);
});

test('whole-body velocity moves the tool as asked, sharing the work with the base', () => {
  const twist = [0.1, -0.05, 0.08, 0, 0, 0.1];
  const qd = wholeBodyVelocity(Q, twist, JOINTS.map(() => 1), [...Q.slice(0, 3), 0, -1.2, 2, -0.8, 0, 0], 1e-3);
  const fs = frames(Q);
  const J = jacobian(fs, transform(fs[DOF - 1], TOOL));
  J.forEach((row, r) => close(row.reduce((s, v, i) => s + v * qd[i], 0), twist[r], 1e-3, `twist ${r}`));
  assert.ok(Math.hypot(qd[0], qd[1]) > 1e-3);
});

test('box distance has the right sign and gradient', () => {
  const o = { center: [1, 2, 3] as [number, number, number], half: [0.5, 0.2, 0.4] as [number, number, number], yaw: 0.6 };
  close(boxDistance(o, [1, 2, 3.9]).d, 0.5, 1e-9);
  close(boxDistance(o, [1, 2, 3]).d, -0.2, 1e-9);
  const p: [number, number, number] = [1.8, 2.5, 3.6];
  const { d, n } = boxDistance(o, p);
  n.forEach((v, i) => close((boxDistance(o, p.map((x, k) => x + (k === i ? 1e-6 : 0)) as typeof p).d - d) / 1e-6, v, 1e-4));
});

const arch = new ArmScene([-1.775, -1.2, Math.PI], [CONVEYOR, ...ARCH, RACK], TYPICAL.half);
const under = armIK(arch.base, [0, -1.2, 2, -0.8, 0, 0], levelPose([-3.125, -1.2, 0.835], Math.PI))!;

test('the proximity gradient matches finite differences', () => {
  const q = under.map((v, i) => v + [0.05, -0.1, 0.02, 0.05, 0.1, 0][i]);
  const { cost, grad } = arch.proximity(q, 0.3);
  assert.ok(cost > 0);
  grad.forEach((g, i) => close((arch.proximity(q.map((v, k) => v + (k === i ? 1e-6 : 0)), 0.3).cost - cost) / 1e-6, g, 1e-3));
});

test('planning under the scanner: the straight move hits it, the plan does not', () => {
  assert.equal(arch.moveFree(TUCK, under), false);
  for (const seed of [1, 2, 3]) {
    const plan = rrtConnect(arch, TUCK, under, makeRng(seed))!;
    assert.deepEqual(plan.path[0], TUCK);
    assert.deepEqual(plan.path.at(-1), under);
    const smooth = optimize(arch, shortcut(arch, plan.path, makeRng(seed)));
    for (let i = 1; i < smooth.length; i++) assert.ok(arch.moveFree(smooth[i - 1], smooth[i]));
    assert.ok(pathLength(smooth) <= pathLength(plan.path) + 1e-9);
  }
});

test('trajectories start and stop at rest, stay within limits, and have consistent derivatives', () => {
  const t = new Trajectory([[0, 0], [1, 0.2], [1.5, 1], [1, 2]], [1, 1.5], [2, 3]);
  assert.deepEqual(t.at(0).q, [0, 0]);
  [t.at(0), t.at(t.duration)].forEach((s) => s.qd.forEach((v) => close(v, 0, 1e-9)));
  const h = 1e-5;
  for (let k = 1; k < 40; k++) {
    const time = (t.duration * k) / 40;
    const s = t.at(time);
    s.qd.forEach((v, i) => {
      assert.ok(Math.abs(v) <= [1, 1.5][i] * 1.01);
      assert.ok(Math.abs(s.qdd[i]) <= [2, 3][i] * 1.01);
      close((t.at(time + h).q[i] - t.at(time - h).q[i]) / (2 * h), v, 1e-3);
      close((t.at(time + h).qd[i] - t.at(time - h).qd[i]) / (2 * h), s.qdd[i], 1e-2);
    });
  }
});

test('the base path goes around the rack', () => {
  const path = planBase([2, 0], [-1.8, 0], [PALLET, RACK, CONVEYOR], ROOM, 1.03)!;
  for (let i = 1; i < path.length; i++)
    for (let k = 0; k <= 10; k++) {
      const p = [0, 1].map((d) => path[i - 1][d] + ((path[i][d] - path[i - 1][d]) * k) / 10);
      assert.ok(boxDistance(RACK, [p[0], p[1], 0.7]).d >= 0.99);
    }
});

test('the EKF pulls a wrong position back to the truth', () => {
  const ekf = new BaseEKF([0.2, -0.1, 0.05]);
  ekf.P = [[0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.01]];
  for (let k = 0; k < 20; k++)
    for (const m of [[3, 0], [0, 3], [-3, -2]] as [number, number][]) ekf.correct(m, Math.hypot(...m), Math.atan2(m[1], m[0]), 0.02, 0.01);
  ekf.x.forEach((v) => close(v, 0, 1e-3));
  assert.ok(ekf.P[0][0] < 1e-3);
});

test('the safe acceleration uses exactly the allowed share of suction', () => {
  const a = safeAcceleration(8, 0.16, 0.8, 0.85);
  close(suctionLoad([0, 0, 8 * (9.81 + a)], 0.16, 0.8), 0.85, 1e-9);
  assert.ok(safeAcceleration(13, 0.18, 0.3) < 0);
});

test('the quick collision check agrees with the exact one', () => {
  const rng = makeRng(5);
  for (let k = 0; k < 300; k++) {
    const q = TUCK.map((v, i) => v + (rng.uniform() - 0.5) * (i < 3 ? 2.5 : 1));
    assert.equal(arch.free(q), arch.clearance(q) > 0.015);
  }
});
