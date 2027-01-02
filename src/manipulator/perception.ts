/**
 * Finding boxes with a depth camera on the robot's mast. The simulator gives a
 * noisy depth image and says which object each pixel belongs to, which stands in
 * for a trained segmentation network. Everything after that (planes, edges, pose,
 * and size) is worked out from the depth.
 */
import type { Rng } from '../portfolio/random.ts';
import { transform, type Frame } from './kinematics.ts';
import type { Vec3 } from './robot.ts';

/** The camera, in the turret's frame: looking forward and down. */
export const CAMERA = { at: [-0.02, 0.24, 1.35] as Vec3, pitch: 0.6, cols: 128, rows: 96, width: 1.05, height: 0.9 };

/** Ray through each pixel in the turret's frame, scaled so depth 1 is 1 m ahead. */
export const RAYS: Vec3[] = (() => {
  const c = Math.cos(CAMERA.pitch);
  const s = Math.sin(CAMERA.pitch);
  return Array.from({ length: CAMERA.rows * CAMERA.cols }, (_, i): Vec3 => {
    const right = (((i % CAMERA.cols) + 0.5) / CAMERA.cols - 0.5) * CAMERA.width;
    const up = (0.5 - (Math.floor(i / CAMERA.cols) + 0.5) / CAMERA.rows) * CAMERA.height;
    return [c + up * s, -right, -s + up * c];
  });
})();
const PIXEL = CAMERA.width / CAMERA.cols; // m per pixel at 1 m

export interface Detection {
  center: Vec3;
  half: Vec3;
  /** Direction the front face points away from, so the heading to grab it. */
  yaw: number;
  /** Middle of the front face. */
  face: Vec3;
  topVisible: boolean;
}

const quantile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
const ascending = (a: number, b: number) => a - b;

/** Adds the error a real depth camera has: worse farther away, and some lost pixels. */
export const noisyDepth = (depth: number, rng: Rng) => (rng.uniform() < 0.02 ? 0 : depth + (0.001 + 0.0012 * depth * depth) * rng.normal());

/**
 * Turns a depth image into boxes. `label` is the object at each pixel, or -1.
 * `turret` is where the robot believes the camera's mount is, so an error in the
 * robot's own position carries over to the boxes.
 */
export function findBoxes(depth: ArrayLike<number>, label: ArrayLike<number>, turret: Frame, rng: Rng): { boxes: Detection[]; cloud: Vec3[] } {
  const clouds = new Map<number, Vec3[]>();
  for (let i = 0; i < RAYS.length; i++) {
    if (label[i] < 0 || depth[i] <= 0) continue;
    const r = RAYS[i];
    const local: Vec3 = [CAMERA.at[0] + depth[i] * r[0], CAMERA.at[1] + depth[i] * r[1], CAMERA.at[2] + depth[i] * r[2]];
    if (!clouds.has(label[i])) clouds.set(label[i], []);
    clouds.get(label[i])!.push(transform(turret, local));
  }
  const groups = [...clouds.values()];
  return { boxes: groups.flatMap((points) => fitBox(points, turret, rng) ?? []), cloud: groups.flat() };
}

// [region fit]
/** Fits an upright box to the points on its visible front and top. */
export function fitBox(points: Vec3[], camera: Frame, rng: Rng): Detection | null {
  if (points.length < 80) return null;
  // RANSAC for the front: the vertical plane that the most points agree with.
  let front: Vec3[] = [];
  for (let k = 0; k < 80; k++) {
    const a = points[Math.floor(rng.uniform() * points.length)];
    const b = points[Math.floor(rng.uniform() * points.length)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.08) continue;
    const n = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
    const near = points.filter((p) => Math.abs((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]) < 0.01);
    if (near.length > front.length) front = near;
  }
  if (front.length < 60) return null;

  // Least squares line through those points, seen from above.
  const mean = [0, 1].map((d) => front.reduce((s, p) => s + p[d], 0) / front.length);
  let xx = 0, xy = 0, yy = 0;
  for (const p of front) {
    xx += (p[0] - mean[0]) ** 2;
    xy += (p[0] - mean[0]) * (p[1] - mean[1]);
    yy += (p[1] - mean[1]) ** 2;
  }
  const along = Math.atan2(2 * xy, xx - yy) / 2;
  let n = [-Math.sin(along), Math.cos(along)]; // points into the box
  if (n[0] * (mean[0] - camera.p[0]) + n[1] * (mean[1] - camera.p[1]) < 0) n = [-n[0], -n[1]];
  const into = (p: Vec3) => (p[0] - mean[0]) * n[0] + (p[1] - mean[1]) * n[1];
  const side = (p: Vec3) => -(p[0] - mean[0]) * n[1] + (p[1] - mean[1]) * n[0];
  // [endregion]

  // Edges. A pixel covers some width, so the real edge is about half a pixel out.
  const range = Math.hypot(mean[0] - camera.p[0], mean[1] - camera.p[1], 1);
  const edge = (PIXEL * range) / 2;
  const sides = front.map(side).sort(ascending);
  const heights = front.map((p) => p[2]).sort(ascending);
  const left = quantile(sides, 0.01) - edge;
  const right = quantile(sides, 0.99) + edge;
  const bottom = quantile(heights, 0.01) - edge;
  const behind = points.filter((p) => into(p) > 0.025);
  const level = quantile(behind.map((p) => p[2]).sort(ascending), 0.75);
  const top = behind.filter((p) => Math.abs(p[2] - level) < 0.015);
  const topVisible = top.length > 40 && level > quantile(heights, 0.9);
  const roof = topVisible ? top.reduce((s, p) => s + p[2], 0) / top.length : quantile(heights, 0.99) + edge;
  const deep = topVisible ? quantile(top.map(into).sort(ascending), 0.99) + edge : 0.33;

  const mid = (left + right) / 2;
  const z = (roof + bottom) / 2;
  const at = (d: number): Vec3 => [mean[0] - mid * n[1] + d * n[0], mean[1] + mid * n[0] + d * n[1], z];
  return { center: at(deep / 2), half: [deep / 2, (right - left) / 2, (roof - bottom) / 2], yaw: Math.atan2(n[1], n[0]), face: at(0), topVisible };
}
