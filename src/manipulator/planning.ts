/** Collision checks, base path planning (A*), and arm planning (RRT-Connect). */
import { astar } from '../livelab/astar.ts';
import type { Rng } from '../portfolio/random.ts';
import { frames, jacobian, toolPose, transform } from './kinematics.ts';
import { ARM, ARM_SPHERES, BASE, BASE_HALF, BASE_Z, DOF, JOINTS, TOOL, type Vec3 } from './robot.ts';

export interface Obstacle { center: Vec3; half: Vec3; yaw?: number }

/** Signed distance from a point to a box, and the direction that increases it. */
export function boxDistance(o: Obstacle, p: Vec3): { d: number; n: Vec3 } {
  const c = Math.cos(o.yaw ?? 0);
  const s = Math.sin(o.yaw ?? 0);
  const dx = p[0] - o.center[0];
  const dy = p[1] - o.center[1];
  const local = [c * dx + s * dy, -s * dx + c * dy, p[2] - o.center[2]];
  const over = local.map((v, i) => Math.abs(v) - o.half[i]);
  const n = [0, 0, 0];
  let d: number;
  if (Math.max(...over) > 0) {
    d = Math.hypot(...over.map((v) => Math.max(0, v)));
    over.forEach((v, i) => (n[i] = v > 0 ? (v / d) * Math.sign(local[i]) : 0));
  } else {
    const i = over.indexOf(Math.max(...over));
    d = over[i];
    n[i] = Math.sign(local[i]) || 1;
  }
  return { d, n: [c * n[0] - s * n[1], s * n[0] + c * n[1], n[2]] };
}

const GAP = 0.015; // m, smallest allowed

/** Quick check that a sphere can't be within `reach` of a box. */
function farFrom(o: Obstacle, p: Vec3, reach: number): boolean {
  const limit = Math.hypot(o.half[0], o.half[1], o.half[2]) + reach;
  const dx = p[0] - o.center[0], dy = p[1] - o.center[1], dz = p[2] - o.center[2];
  return dx * dx + dy * dy + dz * dz > limit * limit;
}

/** What the arm must avoid with the base parked, and what it's holding. */
export class ArmScene {
  readonly base: number[];
  readonly obstacles: Obstacle[];
  readonly spheres: [number, Vec3, number][];

  constructor(base: number[], obstacles: Obstacle[], held?: Vec3) {
    this.base = base;
    this.obstacles = [...obstacles, { center: [base[0], base[1], BASE_Z], half: BASE_HALF, yaw: base[2] }];
    this.spheres = ARM_SPHERES.slice();
    if (held) {
      // Small spheres over the box's surface, big enough to reach past its corners.
      const inset = 0.04;
      const along = (half: number, n: number) => Array.from({ length: n }, (_, k) => (half - inset) * ((2 * k) / (n - 1) - 1));
      const [xs, ys, zs] = [along(held[0], 3), along(held[1], 4), along(held[2], 3)];
      xs.forEach((x, a) => ys.forEach((y, b) => zs.forEach((z, c) => {
        const inside = a === 1 && b % 3 !== 0 && c === 1;
        if (!inside) this.spheres.push([DOF - 1, [TOOL[0] + held[0] + x, y, z], inset * Math.sqrt(3)]);
      })));
    }
  }

  /** Smallest gap between the arm and anything else. Stops early once below `enough`. */
  clearance(arm: ArrayLike<number>, enough = -Infinity): number {
    const fs = frames([...this.base, ...Array.from(arm)]);
    let best = Infinity;
    for (const [joint, at, r] of this.spheres) {
      const p = transform(fs[joint], at);
      best = Math.min(best, p[2] - r);
      for (const o of this.obstacles) {
        if (enough > 0 && farFrom(o, p, r + enough)) continue;
        best = Math.min(best, boxDistance(o, p).d - r);
      }
      if (best < enough) return best;
    }
    return best;
  }

  free = (arm: ArrayLike<number>) => this.clearance(arm, GAP) > GAP;

  /** Checks a straight joint-space move in small steps. */
  moveFree(a: number[], b: number[]) {
    const steps = Math.ceil(Math.max(...a.map((v, i) => Math.abs(b[i] - v))) / 0.06);
    for (let k = 1; k <= steps; k++) if (!this.free(a.map((v, i) => v + ((b[i] - v) * k) / steps))) return false;
    return true;
  }

  /** Cost of being closer than `margin`, and its gradient over the arm joints. */
  proximity(arm: number[], margin: number): { cost: number; grad: number[] } {
    const fs = frames([...this.base, ...arm]);
    const grad = new Array(ARM).fill(0);
    let cost = 0;
    for (const [joint, at, r] of this.spheres) {
      const p = transform(fs[joint], at);
      let J: number[][] | undefined;
      const add = (d: number, n: Vec3) => {
        if (d >= margin) return;
        const pushed = d < 0 ? 1 : (margin - d) / margin; // slope of the cost
        cost += d < 0 ? margin / 2 - d : (margin - d) ** 2 / (2 * margin);
        J ??= jacobian(fs, p, joint);
        for (let i = 0; i < ARM; i++) grad[i] -= pushed * (n[0] * J[0][BASE + i] + n[1] * J[1][BASE + i] + n[2] * J[2][BASE + i]);
      };
      add(p[2] - r, [0, 0, 1]);
      for (const o of this.obstacles) {
        if (farFrom(o, p, r + margin)) continue;
        const { d, n } = boxDistance(o, p);
        add(d - r, n);
      }
    }
    return { cost, grad };
  }
}

/* ---------- Arm: RRT-Connect ---------- */

interface Node { q: number[]; parent: number }
export interface ArmPlan { path: number[][]; tree: [Vec3, Vec3][]; nodes: number }

const distance = (a: number[], b: number[]) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
  return Math.sqrt(s);
};

// [region rrt]
/** Grows one tree from the start and one from the goal until they meet. */
export function rrtConnect(scene: ArmScene, start: number[], goal: number[], rng: Rng, maxNodes = 6000): ArmPlan | null {
  const STEP = 0.25; // rad
  const trees: Node[][] = [[{ q: start, parent: -1 }], [{ q: goal, parent: -1 }]];
  const limits = JOINTS.slice(BASE);

  /** Takes one step from the nearest node toward q. */
  const extend = (tree: Node[], q: number[]): 'trapped' | 'advanced' | 'reached' => {
    let near = 0;
    for (let i = 1; i < tree.length; i++) if (distance(tree[i].q, q) < distance(tree[near].q, q)) near = i;
    const from = tree[near].q;
    const d = distance(from, q);
    const next = d <= STEP ? q : from.map((v, i) => v + ((q[i] - v) * STEP) / d);
    if (!scene.moveFree(from, next)) return 'trapped';
    tree.push({ q: next, parent: near });
    return d <= STEP ? 'reached' : 'advanced';
  };

  let side = 0;
  let found = scene.moveFree(start, goal);
  if (found) trees[0].push({ q: goal, parent: 0 });
  while (!found && trees[0].length + trees[1].length < maxNodes) {
    // Mostly sample around the start and goal, and sometimes anywhere.
    const wide = rng.uniform() < 0.2;
    const sample = limits.map((l, i) => {
      const min = wide ? l.min : Math.max(l.min, Math.min(start[i], goal[i]) - 0.6);
      const max = wide ? l.max : Math.min(l.max, Math.max(start[i], goal[i]) + 0.6);
      return min + rng.uniform() * (max - min);
    });
    if (extend(trees[side], sample) !== 'trapped') {
      const meet = trees[side].at(-1)!.q;
      let result: string;
      do result = extend(trees[1 - side], meet);
      while (result === 'advanced');
      found = result === 'reached';
    }
    side = 1 - side;
  }
  if (!found) return null;
  // [endregion]

  const trace = (tree: Node[]) => {
    const out: number[][] = [];
    for (let i = tree.length - 1; i >= 0; i = tree[i].parent) out.push(tree[i].q);
    return out;
  };
  const path = [...trace(trees[0]).reverse(), ...trace(trees[1]).slice(trees[1].length > 1 ? 1 : 0)];
  const at = (q: number[]) => toolPose([...scene.base, ...q]).p;
  const tree = trees.flatMap((t) => {
    const points = t.map((n) => at(n.q));
    return t.flatMap((n, i): [Vec3, Vec3][] => (n.parent < 0 ? [] : [[points[n.parent], points[i]]]));
  });
  if (distance(path.at(-1)!, goal) > 1e-9) path.push(goal);
  return { path, tree, nodes: trees[0].length + trees[1].length };
}

/** Tries to replace random stretches of the path with straight moves. */
export function shortcut(scene: ArmScene, path: number[][], rng: Rng, tries = 60): number[][] {
  let out = path.slice();
  for (let k = 0; k < tries && out.length > 2; k++) {
    const i = Math.floor(rng.uniform() * (out.length - 2));
    const j = i + 2 + Math.floor(rng.uniform() * (out.length - i - 2));
    if (scene.moveFree(out[i], out[j])) out = [...out.slice(0, i + 1), ...out.slice(j)];
  }
  return out;
}

/* ---------- Base: A* on a floor grid ---------- */

export const CELL = 0.1;

/** A floor path with rounded corners that keeps `radius` away from obstacles, or null. */
export function planBase(from: number[], to: number[], obstacles: Obstacle[], room: { x: number; y: number }, radius: number): [number, number][] | null {
  const cols = Math.round((2 * room.x) / CELL);
  const rows = Math.round((2 * room.y) / CELL);
  const blocked = new Uint8Array(rows * cols);
  const center = (i: number): [number, number] => [((i % cols) + 0.5) * CELL - room.x, (Math.floor(i / cols) + 0.5) * CELL - room.y];
  const gap = (x: number, y: number) =>
    Math.min(room.x - Math.abs(x) + 0.35, room.y - Math.abs(y) + 0.35, ...obstacles.map((o) => boxDistance({ ...o, center: [o.center[0], o.center[1], 0] }, [x, y, 0]).d));
  for (let i = 0; i < blocked.length; i++) blocked[i] = gap(...center(i)) < radius ? 1 : 0;
  const cell = ([x, y]: number[]) => Math.floor((y + room.y) / CELL) * cols + Math.floor((x + room.x) / CELL);
  const s = cell(from);
  const g = cell(to);
  blocked[s] = blocked[g] = 0;
  const { path } = astar({ rows, cols, blocked }, s, g, { connectivity: 8 });
  if (!path.length) return null;

  // Keep only the corners: skip ahead while the straight line is clear.
  const points = path.map(center);
  points[0] = [from[0], from[1]];
  points[points.length - 1] = [to[0], to[1]];
  const clear = (a: number[], b: number[]) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05);
    for (let k = 1; k < n; k++) if (gap(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) < radius - 0.03) return false;
    return true;
  };
  const corners = [points[0]];
  for (let i = 0; i < points.length - 1; ) {
    let k = points.length - 1;
    while (k > i + 1 && !clear(points[i], points[k])) k--;
    corners.push(points[k]);
    i = k;
  }
  // Round each corner as widely as the clearance allows.
  for (const cut of [0.8, 0.5, 0.3, 0.15]) {
    const line = roundCorners(corners, cut);
    if (line.every((p, i) => i === 0 || clear(line[i - 1], p))) return line;
  }
  return corners;
}

/** Replaces each corner with a curve that starts and ends `cut` meters from it. */
function roundCorners(p: [number, number][], cut: number): [number, number][] {
  return p.flatMap((c, i) => {
    if (i === 0 || i === p.length - 1) return [c];
    const toward = (o: [number, number]) => {
      const d = Math.hypot(o[0] - c[0], o[1] - c[1]);
      const f = Math.min(cut, d / 2) / d;
      return [c[0] + f * (o[0] - c[0]), c[1] + f * (o[1] - c[1])];
    };
    const a = toward(p[i - 1]);
    const b = toward(p[i + 1]);
    return Array.from({ length: 9 }, (_, k): [number, number] => {
      const t = k / 8;
      return [0, 1].map((d) => (1 - t) ** 2 * a[d] + 2 * t * (1 - t) * c[d] + t * t * b[d]) as [number, number];
    });
  });
}
