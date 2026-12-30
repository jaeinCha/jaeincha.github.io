/** Trajectory optimization and timing. */
import { ArmScene } from './planning.ts';

/** Spaces points evenly along a path. */
export function resample(path: number[][], n: number): number[][] {
  const at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(...path[i].map((v, k) => v - path[i - 1][k])));
  const total = at.at(-1)!;
  let i = 0;
  return Array.from({ length: n }, (_, k) => {
    const s = (total * k) / (n - 1);
    while (i < path.length - 2 && at[i + 1] < s) i++;
    const f = at[i + 1] > at[i] ? Math.min(1, (s - at[i]) / (at[i + 1] - at[i])) : 0;
    return path[i].map((v, d) => v + f * (path[i + 1][d] - v));
  });
}

export const pathLength = (path: number[][]) =>
  path.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((v, k) => v - path[i][k])), 0);

// [region optimize]
/**
 * Bends a collision-free path into a short, smooth one that keeps its distance.
 * Gradient descent on (squared steps between waypoints) + (closeness to obstacles),
 * in the style of CHOMP: each update is smoothed by solving K x = gradient, where
 * K links neighboring waypoints, so the whole path bends instead of one point.
 * A step that would hit something is dropped and tried smaller next time, so the
 * path is always free of collisions.
 */
export function optimize(scene: ArmScene, path: number[][], { points = 24, iterations = 30, margin = 0.1, push = 0.006, pull = 0.3 } = {}): number[][] {
  let q = resample(path, points);
  const terms = [
    { gradient: (p: number[]) => scene.proximity(p, margin).grad, rate: push, most: push },
    { gradient: (p: number[], i: number) => p.map((v, d) => 2 * v - q[i][d] - q[i + 2][d]), rate: pull, most: pull },
  ];
  for (let it = 0; it < iterations; it++) {
    for (const term of terms) {
      const step = solveEach(q.slice(1, -1).map(term.gradient));
      const next = q.map((p, i) => (i === 0 || i === points - 1 ? p : p.map((v, d) => v - term.rate * step[i - 1][d])));
      const free = next.every((p, i) => i === 0 || scene.moveFree(next[i - 1], p));
      if (free) q = next;
      term.rate = free ? Math.min(term.most, term.rate * 1.5) : term.rate / 3;
    }
  }
  return q;
}
// [endregion]

/** Solves K x = g for each joint. */
function solveEach(g: number[][]): number[][] {
  const columns = g[0].map((_, d) => solveTridiagonal(g.map((row) => row[d])));
  return g.map((_, i) => columns.map((c) => c[i]));
}

/** Solves K x = b, where K has 2 on the diagonal and -1 beside it. */
function solveTridiagonal(b: number[]): number[] {
  const n = b.length;
  const c = new Array(n);
  const x = b.slice();
  c[0] = -0.5;
  x[0] /= 2;
  for (let i = 1; i < n; i++) {
    const m = 2 + c[i - 1];
    c[i] = -1 / m;
    x[i] = (x[i] + x[i - 1]) / m;
  }
  for (let i = n - 2; i >= 0; i--) x[i] -= c[i] * x[i + 1];
  return x;
}

export interface Sample { q: number[]; qd: number[]; qdd: number[] }

/**
 * Times a path so it starts and stops at rest and respects speed and acceleration
 * limits: a natural cubic spline through the waypoints, traveled with a
 * minimum-jerk profile, slowed down until every limit holds.
 */
export class Trajectory {
  readonly duration: number;
  private points: number[][];
  private curve: number[][];

  constructor(points: number[][], maxVel: number[], maxAcc: number[]) {
    this.points = points.length > 1 ? points : [points[0], points[0]];
    this.curve = splineSecondDerivatives(this.points);
    let v = 0;
    let a = 0;
    for (let k = 0; k <= 200; k++) {
      const s = this.sample(k / 200, 1);
      s.qd.forEach((x, i) => (v = Math.max(v, Math.abs(x) / maxVel[i])));
      s.qdd.forEach((x, i) => (a = Math.max(a, Math.abs(x) / maxAcc[i])));
    }
    this.duration = Math.max(0.05, v, Math.sqrt(a));
  }

  at(t: number): Sample {
    return this.sample(Math.min(1, Math.max(0, t / this.duration)), this.duration);
  }

  private sample(u: number, T: number): Sample {
    const n = this.points.length - 1;
    // Minimum-jerk progress along the path, and its derivatives.
    const s = n * u ** 3 * (10 - 15 * u + 6 * u * u);
    const sd = (n * 30 * u * u * (1 - u) ** 2) / T;
    const sdd = (n * 60 * u * (1 - u) * (1 - 2 * u)) / (T * T);
    const i = Math.min(n - 1, Math.floor(s));
    const f = s - i;
    const g = 1 - f;
    const q: number[] = [], qd: number[] = [], qdd: number[] = [];
    this.points[i].forEach((p0, d) => {
      const p1 = this.points[i + 1][d];
      const m0 = this.curve[i][d];
      const m1 = this.curve[i + 1][d];
      const slope = p1 - p0 + ((1 - 3 * g * g) * m0 + (3 * f * f - 1) * m1) / 6;
      q.push(g * p0 + f * p1 + ((g ** 3 - g) * m0 + (f ** 3 - f) * m1) / 6);
      qd.push(slope * sd);
      qdd.push(slope * sdd + (g * m0 + f * m1) * sd * sd);
    });
    return { q, qd, qdd };
  }
}

function splineSecondDerivatives(p: number[][]): number[][] {
  const n = p.length;
  const m = p.map((r) => r.map(() => 0));
  const c = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const k = 4 - c[i - 1];
    c[i] = 1 / k;
    m[i] = p[i].map((v, d) => (6 * (p[i + 1][d] - 2 * v + p[i - 1][d]) - m[i - 1][d]) / k);
  }
  for (let i = n - 2; i > 0; i--) m[i] = m[i].map((v, d) => v - c[i] * m[i + 1][d]);
  return m;
}
