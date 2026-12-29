/**
 * Monte Carlo localization with range sensors on a small floor plan, for the
 * MCL study note. Follows Probabilistic Robotics: the particle filter (4.3), MCL
 * (8.3), and random particles for recovery (8.3.5).
 */
import { makeRng, type Rng } from './random.ts';

export interface Pose { x: number; y: number; theta: number }
export interface Particle extends Pose { w: number }
type Wall = [x1: number, y1: number, x2: number, y2: number];

export const WIDTH = 20; // m
export const HEIGHT = 12;
export const DT = 0.1; // s
export const SENSE_EVERY = 5; // steps between range scans
export const BEAMS = 8;
export const MAX_RANGE = 8;
const RANGE_NOISE = 0.15; // m, the real sensor
const SPEED = 1; // m/s
const TURN = 1.5; // rad/s

/* ---------- The building: rooms on both sides of a corridor ---------- */

// Every room is a different size, so each one can be told apart.
const TOP = [0, 5, 12, WIDTH];
const BOTTOM = [0, 11, WIDTH];
const middles = (edges: number[]) => edges.slice(1).map((e, i) => (edges[i] + e) / 2);
const DOOR = 0.8; // half width
const sideWalls = (edges: number[], y: number, far: number): Wall[] => [
  ...edges.slice(1, -1).map((x): Wall => [x, y, x, far]),
  ...middles(edges).flatMap((m, i): Wall[] => [[edges[i], y, m - DOOR, y], [m + DOOR, y, edges[i + 1], y]]),
];
export const WALLS: Wall[] = [
  [0, 0, WIDTH, 0], [0, HEIGHT, WIDTH, HEIGHT], [0, 0, 0, HEIGHT], [WIDTH, 0, WIDTH, HEIGHT],
  ...sideWalls(TOP, 7, HEIGHT),
  ...sideWalls(BOTTOM, 5, 0),
];

/** Walls by direction, as [position, from, to, position, ...], for speed. */
const VERTICAL = Float64Array.from(WALLS.filter((w) => w[0] === w[2]).flatMap(([x, a, , b]) => [x, Math.min(a, b), Math.max(a, b)]));
const LEVEL = Float64Array.from(WALLS.filter((w) => w[1] === w[3]).flatMap(([a, y, b]) => [y, Math.min(a, b), Math.max(a, b)]));

/** Distance along one axis to the nearest wall across it. */
function nearest(walls: Float64Array, a: number, b: number, da: number, db: number, best: number) {
  for (let i = 0; i < walls.length; i += 3) {
    const t = (walls[i] - a) / da;
    if (t < 0 || t >= best) continue;
    const at = b + t * db;
    if (at >= walls[i + 1] && at <= walls[i + 2]) best = t;
  }
  return best;
}

/** Distance to the nearest wall along a ray, up to MAX_RANGE. */
export function castRay(x: number, y: number, angle: number): number {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  return nearest(LEVEL, y, x, dy, dx, nearest(VERTICAL, x, y, dx, dy, MAX_RANGE));
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const beamAngle = (i: number) => (i * 2 * Math.PI) / BEAMS;

/* ---------- The three steps of the filter ---------- */

// [region motion]
/** Predict: move a pose by the command, with noise that grows with the motion. */
export function move(p: Pose, v: number, w: number, rng: Rng) {
  const vHat = v + 0.15 * Math.abs(v) * rng.normal() + 0.02 * rng.normal();
  const wHat = w + 0.15 * Math.abs(w) * rng.normal() + 0.05 * rng.normal();
  p.theta += wHat * DT;
  p.x += vHat * Math.cos(p.theta) * DT;
  p.y += vHat * Math.sin(p.theta) * DT;
}
// [endregion]

// [region sensor]
/** Weight: how likely is this scan if the robot were at this pose? */
export function likelihood(p: Pose, scan: number[]): number {
  if (p.x < 0 || p.x > WIDTH || p.y < 0 || p.y > HEIGHT) return 0;
  const sigma = 0.5; // wider than the real sensor noise, so near misses survive
  let q = 1;
  scan.forEach((z, i) => {
    const error = z - castRay(p.x, p.y, p.theta + beamAngle(i));
    q *= 0.9 * Math.exp(-0.5 * (error / sigma) ** 2) + 0.1; // 0.1: random readings
  });
  return q;
}
// [endregion]

// [region resample]
/** Resample: draw particles in proportion to weight, with one random number. */
export function resample(particles: Particle[], rng: Rng): Particle[] {
  const n = particles.length;
  const total = particles.reduce((s, p) => s + p.w, 0);
  const start = rng.uniform() / n;
  const out: Particle[] = [];
  let i = 0;
  let sum = particles[0].w / total;
  for (let m = 0; m < n; m++) {
    const u = start + m / n;
    while (u > sum && i < n - 1) sum += particles[++i].w / total;
    out.push({ ...particles[i], w: 1 / n });
  }
  return out;
}
// [endregion]

export function randomPose(rng: Rng): Pose {
  return { x: rng.uniform() * WIDTH, y: rng.uniform() * HEIGHT, theta: (rng.uniform() - 0.5) * 2 * Math.PI };
}

/* ---------- The robot and the filter together ---------- */

const CORRIDOR = 6;
const TOP_ROOMS = middles(TOP).map((x) => ({ x, y: 9.5 }));
const BOTTOM_ROOMS = middles(BOTTOM).map((x) => ({ x, y: 2.5 }));
/** Visits every room, crossing the corridor. */
const TOUR = [TOP_ROOMS[0], BOTTOM_ROOMS[0], TOP_ROOMS[1], TOP_ROOMS[2], BOTTOM_ROOMS[1]];

export class RangeLocalization {
  readonly robot: Pose = { x: 1, y: CORRIDOR, theta: 0 };
  particles: Particle[] = [];
  scan: number[] = [];
  step = 0;
  /** Distance from the estimate to the robot after each scan. */
  readonly errors: number[] = [];
  /** Add random particles when the scans stop matching. */
  recovery: boolean;
  private slow = 0;
  private fast = 0;
  private room = 0;
  private route: { x: number; y: number }[] = [];
  private rng: Rng;

  constructor(n: number, seed: number, recovery = true) {
    this.rng = makeRng(seed);
    this.recovery = recovery;
    this.scatter(n);
    this.sense();
  }

  /** Forget everything: spread particles over the whole map. */
  scatter(n: number) {
    this.particles = Array.from({ length: n }, () => ({ ...randomPose(this.rng), w: 1 / n }));
    this.slow = this.fast = 0;
    this.estimate = this.mean();
  }

  /** Move the robot without telling the filter: the kidnapped robot problem. */
  kidnap(x: number, y: number) {
    this.robot.x = Math.min(WIDTH - 0.4, Math.max(0.4, x));
    this.robot.y = Math.min(HEIGHT - 0.4, Math.max(0.4, y));
    this.route = [];
  }

  /** Best guess: the weighted mean. Misleading while there are several clusters. */
  estimate: Pose = { x: 0, y: 0, theta: 0 };

  private mean(): Pose {
    let x = 0, y = 0, s = 0, c = 0, total = 0;
    for (const p of this.particles) {
      total += p.w;
      x += p.w * p.x;
      y += p.w * p.y;
      s += p.w * Math.sin(p.theta);
      c += p.w * Math.cos(p.theta);
    }
    return { x: x / total, y: y / total, theta: Math.atan2(s, c) };
  }

  error() {
    return Math.hypot(this.estimate.x - this.robot.x, this.estimate.y - this.robot.y);
  }

  advance() {
    const [v, w] = this.drive();
    move(this.robot, v, w, this.rng);
    for (const p of this.particles) move(p, v, w, this.rng);
    const e = this.estimate; // follows the command between scans, without noise
    e.theta += w * DT;
    e.x += v * Math.cos(e.theta) * DT;
    e.y += v * Math.sin(e.theta) * DT;
    if (++this.step % SENSE_EVERY) return;
    this.sense();
    this.correct();
    this.errors.push(this.error());
  }

  private sense() {
    const { x, y, theta } = this.robot;
    this.scan = Array.from({ length: BEAMS }, (_, i) => castRay(x, y, theta + beamAngle(i)) + RANGE_NOISE * this.rng.normal());
  }

  // [region correct]
  private correct() {
    const n = this.particles.length;
    let average = 0;
    for (const p of this.particles) {
      const q = likelihood(p, this.scan);
      average += p.w * q;
      p.w *= q;
    }
    if (average > 0) for (const p of this.particles) p.w /= average;
    else for (const p of this.particles) p.w = 1 / n;
    this.estimate = this.mean(); // before any random particles are added

    // Compare how well scans match now with how well they matched over time.
    this.slow = this.slow ? this.slow + 0.02 * (average - this.slow) : average;
    this.fast = this.fast ? this.fast + 0.2 * (average - this.fast) : average;
    const lost = this.recovery ? Math.max(0, 1 - this.fast / this.slow) : 0;

    // Resample only when a few particles hold most of the weight.
    const effective = 1 / this.particles.reduce((s, p) => s + p.w * p.w, 0);
    if (effective > n / 2 && lost === 0) return;
    this.particles = resample(this.particles, this.rng);
    for (const p of this.particles) if (this.rng.uniform() < lost) Object.assign(p, randomPose(this.rng));
  }
  // [endregion]

  /** Steers through the doors from room to room. */
  private drive(): [number, number] {
    const { robot } = this;
    if (!this.route.length) {
      const next = TOUR[this.room++ % TOUR.length];
      const inTop = robot.y > 7;
      if (inTop || robot.y < 5) {
        const rooms = inTop ? TOP_ROOMS : BOTTOM_ROOMS;
        const edges = inTop ? TOP : BOTTOM;
        const here = rooms[edges.slice(1).findIndex((e) => robot.x <= e)] ?? rooms[rooms.length - 1];
        this.route.push(here, { x: here.x, y: CORRIDOR });
      }
      this.route.push({ x: next.x, y: CORRIDOR }, next);
    }
    const goal = this.route[0];
    if (Math.hypot(goal.x - robot.x, goal.y - robot.y) < 0.15) {
      this.route.shift();
      return [0, 0];
    }
    const off = wrap(Math.atan2(goal.y - robot.y, goal.x - robot.x) - robot.theta);
    const w = Math.max(-TURN, Math.min(TURN, off / DT / 2));
    return [Math.abs(off) > 0.3 ? 0 : SPEED, w];
  }
}
