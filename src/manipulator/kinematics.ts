/** Forward kinematics, Jacobians, and inverse kinematics for the whole robot. */
import { ARM, BASE, DOF, JOINTS, TOOL, type Mat3, type Vec3 } from './robot.ts';

export interface Frame { p: Vec3; R: Mat3 }

const rotateAbout = (R: Mat3, axis: number, angle: number): Mat3 => {
  // R times a rotation about one of its own axes: mixes the other two columns.
  const a = (axis + 1) % 3;
  const b = (axis + 2) % 3;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const out = R.slice();
  for (let r = 0; r < 3; r++) {
    out[3 * r + a] = c * R[3 * r + a] + s * R[3 * r + b];
    out[3 * r + b] = -s * R[3 * r + a] + c * R[3 * r + b];
  }
  return out;
};
export const transform = ({ p, R }: Frame, v: Vec3): Vec3 => [
  p[0] + R[0] * v[0] + R[1] * v[1] + R[2] * v[2],
  p[1] + R[3] * v[0] + R[4] * v[1] + R[5] * v[2],
  p[2] + R[6] * v[0] + R[7] * v[1] + R[8] * v[2],
];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Frame after each joint. */
export function frames(q: ArrayLike<number>): Frame[] {
  let f: Frame = { p: [0, 0, 0], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
  return JOINTS.map((j, i) => {
    const offset = j.offset.slice() as Vec3;
    if (j.type === 'slide') offset[j.axis] += q[i];
    f = { p: transform(f, offset), R: j.type === 'hinge' ? rotateAbout(f.R, j.axis, q[i]) : f.R };
    return f;
  });
}

export function toolPose(q: ArrayLike<number>): Frame {
  const last = frames(q)[DOF - 1];
  return { p: transform(last, TOOL), R: last.R };
}

/** Gripper level and pointing along a heading. */
export const levelPose = (p: Vec3, yaw: number): Frame => ({
  p,
  R: [Math.cos(yaw), -Math.sin(yaw), 0, Math.sin(yaw), Math.cos(yaw), 0, 0, 0, 1],
});

// [region jacobian]
/** 6 x n Jacobian of a point carried by joint `body`: how it moves as each joint does. */
export function jacobian(fs: Frame[], point: Vec3, body = DOF - 1): number[][] {
  const J = Array.from({ length: 6 }, () => new Array(DOF).fill(0));
  for (let i = 0; i <= body; i++) {
    const { R, p } = fs[i];
    const k = JOINTS[i].axis;
    const axis: Vec3 = [R[k], R[3 + k], R[6 + k]];
    const hinge = JOINTS[i].type === 'hinge';
    const linear = hinge ? cross(axis, [point[0] - p[0], point[1] - p[1], point[2] - p[2]]) : axis;
    for (let r = 0; r < 3; r++) {
      J[r][i] = linear[r];
      if (hinge) J[3 + r][i] = axis[r];
    }
  }
  return J;
}
// [endregion]

/** Position and rotation error from one pose to another, as a 6-vector. */
export function poseError(from: Frame, to: Frame): number[] {
  const column = (R: Mat3, k: number): Vec3 => [R[k], R[3 + k], R[6 + k]];
  const w = [0, 0, 0];
  for (let k = 0; k < 3; k++) cross(column(from.R, k), column(to.R, k)).forEach((v, r) => (w[r] += v / 2));
  return [to.p[0] - from.p[0], to.p[1] - from.p[1], to.p[2] - from.p[2], ...w];
}

/** Solves A x = b for a small symmetric positive definite A (Cholesky). */
export function solveSPD(A: number[][], b: number[]): number[] {
  const n = b.length;
  const L = A.map((r) => r.slice());
  const x = b.slice();
  for (let i = 0; i < n; i++) {
    for (let k = 0; k <= i; k++) {
      let s = L[i][k];
      for (let m = 0; m < k; m++) s -= L[i][m] * L[k][m];
      L[i][k] = i === k ? Math.sqrt(Math.max(s, 1e-12)) : s / L[k][k];
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) x[i] -= L[i][k] * x[k];
    x[i] /= L[i][i];
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let k = i + 1; k < n; k++) x[i] -= L[k][i] * x[k];
    x[i] /= L[i][i];
  }
  return x;
}

// [region ik]
/**
 * Joint velocities that move the tool at `twist`. The base and arm share the
 * motion according to `ease` (how freely each joint moves), and whatever freedom
 * is left over is used to move toward `rest`.
 */
export function wholeBodyVelocity(q: number[], twist: number[], ease: number[], rest: number[], damping = 0.02): number[] {
  const fs = frames(q);
  const J = jacobian(fs, transform(fs[DOF - 1], TOOL));
  const pull = q.map((v, i) => (i < BASE ? 0 : 0.5 * (rest[i] - v)));

  // Solve (J W Jt + d2 I) y = twist - J pull, then q' = pull + W Jt y.
  const A = J.map((a, r) => J.map((b, c) => a.reduce((s, v, i) => s + v * ease[i] * b[i], r === c ? damping ** 2 : 0)));
  const y = solveSPD(A, twist.map((v, r) => v - J[r].reduce((s, jr, i) => s + jr * pull[i], 0)));
  return pull.map((v, i) => v + ease[i] * J.reduce((s, row, r) => s + row[i] * y[r], 0));
}
// [endregion]

/** Arm joint angles that reach a pose with the base fixed, or null. */
export function armIK(base: number[], seed: number[], goal: Frame): number[] | null {
  const q = [...base, ...seed];
  const ease = JOINTS.map((_, i) => (i < BASE ? 0 : 1));
  for (let k = 0; k < 150; k++) {
    const e = poseError(toolPose(q), goal);
    const size = Math.hypot(...e);
    if (size < 1e-5) break;
    const scale = Math.min(1, 0.3 / size);
    const dq = wholeBodyVelocity(q, e.map((v) => v * scale), ease, q, 0.01);
    for (let i = BASE; i < DOF; i++) q[i] = Math.min(JOINTS[i].max, Math.max(JOINTS[i].min, q[i] + dq[i]));
  }
  return Math.hypot(...poseError(toolPose(q), goal)) < 1e-3 ? q.slice(BASE, BASE + ARM) : null;
}
