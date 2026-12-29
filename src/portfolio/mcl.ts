/**
 * Browser version of the thesis simulator: a robot on a 10 x 10 map of sand and
 * rock, a sensor that only reports the surface underneath it (right 80% of the
 * time), and a particle filter that estimates the robot's pose from that.
 *
 * Motion model, sensor model, and timing follow the thesis (Section 2) and its
 * ROS2 nodes: 10% velocity noise, 0.1 s steps, weights multiplied at every
 * step, and resampling every 5 s. The drive is a stand-in for the recorded one.
 */
import { makeRng, type Rng } from './random.ts';

export const SIZE = 10; // cells per side, 1 m each, centered on the origin
export const STEP = 0.1; // s
const HALF = SIZE / 2;
const NOISE = 0.1; // standard deviation as a share of the commanded velocity
const ACCURACY = 0.8;
const RESAMPLE_STEPS = 50; // 5 s

export type RockMap = Uint8Array; // row-major from the bottom row; 1 = rock

/** Drive commands: [linear m/s, angular rad/s, seconds]. Stays on the map. */
const QUARTER = Math.PI / 2 / 0.3;
export const DRIVE: [number, number, number][] = [
  [0.5, -0.3, 2 * QUARTER],
  [0.5, 0, 4],
  [0.5, -0.3, QUARTER],
  [0.5, 0, 6],
  [0.5, -0.3, QUARTER],
  [0.5, 0, 8],
  [0.5, -0.3, QUARTER],
  [0.5, 0, 4],
];
export const DRIVE_STEPS = Math.round(DRIVE.reduce((t, d) => t + d[2], 0) / STEP);

function commandAt(step: number): [number, number] {
  let t = step * STEP;
  for (const [v, w, seconds] of DRIVE) {
    if (t < seconds) return [v, w];
    t -= seconds;
  }
  return [0, 0];
}

export function randomMap(rockShare: number, rng: Rng): RockMap {
  return Uint8Array.from({ length: SIZE * SIZE }, () => (rng.uniform() < rockShare ? 1 : 0));
}

/** Surface at a world position: 0 sand, 1 rock, -1 off the map. */
export function surface(map: RockMap, x: number, y: number): number {
  const c = Math.floor(x + HALF);
  const r = Math.floor(y + HALF);
  return c >= 0 && c < SIZE && r >= 0 && r < SIZE ? map[r * SIZE + c] : -1;
}

export class Localization {
  readonly map: RockMap;
  readonly n: number;
  readonly robot = { x: 0, y: 0, theta: 0 };
  readonly path: [number, number][] = [[0, 0]];
  /** Average particle distance from the robot after each step: the thesis metric. */
  readonly history: number[] = [];
  step = 0;
  reading = 0;
  px: Float64Array;
  py: Float64Array;
  pt: Float64Array;
  private weights: Float64Array;
  private rng: Rng;

  constructor(map: RockMap, n: number, start: 'known' | 'unknown', seed: number) {
    this.map = map;
    this.n = n;
    this.rng = makeRng(seed);
    const { uniform, normal } = this.rng;
    const known = start === 'known';
    this.px = Float64Array.from({ length: n }, () => (known ? 0.1 * normal() : (uniform() - 0.5) * SIZE));
    this.py = Float64Array.from({ length: n }, () => (known ? 0.1 * normal() : (uniform() - 0.5) * SIZE));
    this.pt = Float64Array.from({ length: n }, () => (known ? 0.1 * normal() : (uniform() - 0.5) * 2 * Math.PI));
    this.weights = new Float64Array(n).fill(1 / n);
    this.reading = Math.max(0, surface(map, 0, 0));
    this.history.push(this.averageDistance());
  }

  get done() {
    return this.step >= DRIVE_STEPS;
  }

  averageDistance() {
    let sum = 0;
    for (let i = 0; i < this.n; i++) sum += Math.hypot(this.px[i] - this.robot.x, this.py[i] - this.robot.y);
    return sum / this.n;
  }

  advance() {
    if (this.done) return;
    const { normal, uniform } = this.rng;
    const [v, w] = commandAt(this.step);
    this.step++;

    // Robot: commanded velocity plus noise.
    const { robot } = this;
    const rv = v + NOISE * Math.abs(v) * normal();
    robot.x += Math.cos(robot.theta) * rv * STEP;
    robot.y += Math.sin(robot.theta) * rv * STEP;
    robot.theta += (w + NOISE * Math.abs(w) * normal()) * STEP;
    this.path.push([robot.x, robot.y]);

    // Sensor: the surface under the robot, wrong 20% of the time.
    const truth = Math.max(0, surface(this.map, robot.x, robot.y));
    this.reading = uniform() < ACCURACY ? truth : 1 - truth;

    // Particles: same motion model, each with its own noise, then weighting.
    let total = 0;
    for (let i = 0; i < this.n; i++) {
      const pv = v + NOISE * Math.abs(v) * normal();
      this.px[i] += Math.cos(this.pt[i]) * pv * STEP;
      this.py[i] += Math.sin(this.pt[i]) * pv * STEP;
      this.pt[i] += (w + NOISE * Math.abs(w) * normal()) * STEP;
      const s = surface(this.map, this.px[i], this.py[i]);
      this.weights[i] *= s < 0 ? 0 : s === this.reading ? ACCURACY : 1 - ACCURACY;
      total += this.weights[i];
    }
    if (total > 0) for (let i = 0; i < this.n; i++) this.weights[i] /= total;
    else this.weights.fill(1 / this.n);

    if (this.step % RESAMPLE_STEPS === 0) this.resample();
    this.history.push(this.averageDistance());
  }

  private resample() {
    const cumulative = new Float64Array(this.n);
    let sum = 0;
    for (let i = 0; i < this.n; i++) cumulative[i] = sum += this.weights[i];
    const pick = Array.from({ length: this.n }, () => {
      const u = this.rng.uniform() * sum;
      let lo = 0;
      let hi = this.n - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cumulative[mid] < u) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    });
    this.px = Float64Array.from(pick, (i) => this.px[i]);
    this.py = Float64Array.from(pick, (i) => this.py[i]);
    this.pt = Float64Array.from(pick, (i) => this.pt[i]);
    this.weights.fill(1 / this.n);
  }
}
