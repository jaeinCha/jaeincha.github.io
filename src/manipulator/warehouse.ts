/**
 * The whole system in MuJoCo: a robot that finds its way around a warehouse,
 * picks boxes off a stack, and places them on a conveyor. Runs the same in the
 * browser and in the Node tests.
 */
import { makeRng, type Rng } from '../portfolio/random.ts';
import { BaseEKF, wrap } from './ekf.ts';
import { armIK, frames, jacobian, levelPose, poseError, toolPose, transform, wholeBodyVelocity, type Frame } from './kinematics.ts';
import { ARCH, BELT, BOXES, BOX_HALF, BOX_MASS, CONVEYOR, MARKERS, PALLET, RACK, ROOM, TIMESTEP, buildModel } from './model.ts';
import { ArmScene, planBase, rrtConnect, shortcut, type Obstacle } from './planning.ts';
import { BASE, DOF, JOINTS, TOOL, TUCK, type Vec3 } from './robot.ts';
import { Trajectory, optimize, pathLength, resample, type Sample } from './trajectory.ts';

/* The parts of @mujoco/mujoco used here. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Mujoco = any;

export interface Options {
  /** Use the robot's dynamics to compute torques, or only position error. */
  modelBased: boolean;
  /** Correct the base position with wall markers, or trust the wheels. */
  useMarkers: boolean;
  /** Smooth the arm's path, or follow the planner's path as it is. */
  optimizePaths: boolean;
}

/** What the planners last came up with, for drawing. */
export interface PlanView {
  basePath: [number, number][];
  tree: [Vec3, Vec3][];
  rawPath: Vec3[];
  armPath: Vec3[];
}
export interface PlanStats { nodes: number; rawLength: number; length: number; rawTime: number; time: number; clearance: number; rawClearance: number }

type Reference = (t: number) => Sample & { done: boolean };

const GRAVITY = 9.81;
const STANDOFF = { pick: 1.2, place: 1.35 }; // base center to gripper pad
const ROBOT_RADIUS = 1.03; // includes a carried box
const NEAR = 0.15; // straight approach before contact
const vmax = JOINTS.map((j) => j.maxVel);
const amax = JOINTS.map((j) => j.maxAcc);
const zeros = () => new Array(DOF).fill(0);

export class Warehouse {
  readonly model: any;
  readonly data: any;
  readonly options: Options;
  readonly ekf = new BaseEKF([1.2, -1.9, 0]);
  readonly view: PlanView = { basePath: [], tree: [], rawPath: [], armPath: [] };
  readonly plans: PlanStats[] = [];
  status = '';
  delivered = 0;
  misses = 0;
  held = -1;
  /** Reference for each joint, in the robot's own estimate of the world. */
  reference: Sample = { q: [], qd: zeros(), qdd: zeros() };
  private mj: Mujoco;
  private rng: Rng;
  private task: Generator<Reference>;
  private current: Reference;
  private started = 0;
  private steps = 0;
  private slip: number[];
  private mulIn: number[];
  private mulOut: any;
  private ids: { box: number[]; geom: number[]; pad: number };
  private remaining = BOXES.map((_, i) => i);

  constructor(mj: Mujoco, options: Partial<Options> = {}, seed = 1) {
    this.mj = mj;
    this.options = { modelBased: true, useMarkers: true, optimizePaths: true, ...options };
    this.rng = makeRng(seed);
    this.model = mj.MjModel.from_xml_string(buildModel());
    this.data = new mj.MjData(this.model);
    this.mulIn = new Array(this.model.nv).fill(0);
    this.mulOut = new mj.DoubleBuffer(this.model.nv);
    this.ids = {
      box: BOXES.map((_, i) => this.model.body(`box${i}`).id),
      geom: BOXES.map((_, i) => this.model.geom(`box${i}`).id),
      pad: this.model.geom('pad').id,
    };
    // Wheels that slip a little, always the same way: the reason dead reckoning drifts.
    this.slip = [1.02, 1.015, 1.012];
    const q = [...this.ekf.x, ...TUCK];
    q.forEach((v, i) => (this.data.qpos[i] = v));
    this.reference.q = q.slice();
    mj.mj_forward(this.model, this.data);
    this.task = this.work();
    this.current = this.next();
  }

  get time() {
    return this.steps * TIMESTEP;
  }
  /** Where the base really is. */
  get truth(): number[] {
    return Array.from(this.data.qpos.subarray(0, 3));
  }
  /** What the robot believes its joint angles are. */
  get believed(): number[] {
    return [...this.ekf.x, ...Array.from(this.data.qpos.subarray(BASE, DOF) as Float64Array)];
  }
  /** Distance between where the gripper should be and where it is. */
  trackingError() {
    const a = toolPose(this.reference.q).p;
    const b = toolPose(this.believed).p;
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }
  localizationError() {
    return Math.hypot(this.ekf.x[0] - this.data.qpos[0], this.ekf.x[1] - this.data.qpos[1]);
  }
  boxPosition(i: number): Vec3 {
    return Array.from(this.data.xpos.subarray(3 * this.ids.box[i], 3 * this.ids.box[i] + 3)) as Vec3;
  }
  delete() {
    this.mulOut.delete();
    this.data.delete();
    this.model.delete();
  }

  /** One physics step: sense, plan if needed, control, simulate. */
  step() {
    this.localize();
    let ref = this.current(this.time - this.started);
    if (ref.done) {
      this.current = this.next();
      ref = this.current(0);
    }
    this.reference = ref;
    this.control(ref);
    this.moveBelt();
    this.mj.mj_step(this.model, this.data);
    this.steps++;
  }

  private next(): Reference {
    this.started = this.time;
    return this.task.next().value;
  }

  /* ---------- State estimation ---------- */

  private localize() {
    const [, , yaw] = this.truth;
    const v = this.data.qvel;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const wheels = [c * v[0] + s * v[1], -s * v[0] + c * v[1], v[2]].map((x, i) => x * this.slip[i] + 0.01 * Math.abs(x) * this.rng.normal());
    this.ekf.predict(wheels[0], wheels[1], wheels[2], TIMESTEP);
    if (!this.options.useMarkers || this.steps % 50) return; // markers seen 10 times a second
    for (const m of MARKERS) {
      const dx = m[0] - this.data.qpos[0];
      const dy = m[1] - this.data.qpos[1];
      const range = Math.hypot(dx, dy);
      if (range > 5) continue;
      const bearing = wrap(Math.atan2(dy, dx) - yaw);
      this.ekf.correct(m, range + 0.02 * this.rng.normal(), bearing + 0.01 * this.rng.normal(), 0.02, 0.01);
    }
  }

  /* ---------- Control ---------- */

  // [region control]
  /** Turns a reference motion into motor torques. */
  private control(ref: Sample) {
    const q = this.believed;
    const error = ref.q.map((v, i) => v - q[i]);
    const rate = ref.qd.map((v, i) => v - this.data.qvel[i]);
    let torque: number[];
    if (this.options.modelBased) {
      // Computed torque: ask for an acceleration, then use the dynamics
      // (mass matrix M, and gravity, Coriolis, and centrifugal forces) to get it.
      const want = ref.qdd.map((a, i) => a + (i < BASE ? 64 : 400) * error[i] + (i < BASE ? 16 : 40) * rate[i]);
      want.forEach((a, i) => (this.mulIn[i] = a));
      this.mj.mj_mulM(this.model, this.data, this.mulOut, this.mulIn);
      const Ma = this.mulOut.GetView();
      torque = want.map((_, i) => Ma[i] + this.data.qfrc_bias[i]);
      if (this.held >= 0) {
        // Carry the box's weight and inertia too: torque = Jt * force.
        const fs = frames(q);
        const J = jacobian(fs, transform(fs[DOF - 1], [TOOL[0] + BOX_HALF[0], 0, 0]));
        const force = [0, 1, 2].map((r) => BOX_MASS * (J[r].reduce((s, v, i) => s + v * want[i], 0) + (r === 2 ? GRAVITY : 0)));
        torque = torque.map((t, i) => t + J[0][i] * force[0] + J[1][i] * force[1] + J[2][i] * force[2]);
      }
    } else {
      // Fixed gains: only pushes back once there's an error, so the arm sags.
      const stiff = [9000, 9000, 6000, 3000, 5000, 3000, 900, 500, 300];
      torque = error.map((e, i) => stiff[i] * e + 0.16 * stiff[i] * rate[i]);
    }
    torque.forEach((t, i) => (this.data.ctrl[i] = Math.max(-JOINTS[i].maxForce, Math.min(JOINTS[i].maxForce, t))));
  }
  // [endregion]

  /* ---------- The job ---------- */

  private *work(): Generator<Reference> {
    for (;;) {
      while (this.remaining.length) {
        const box = this.remaining[0];
        if (yield* this.pick(box)) {
          yield* this.place(box);
          this.remaining.shift();
        }
      }
      this.status = 'All boxes delivered. Restocking.';
      yield this.hold(3);
      this.restock();
    }
  }

  private *pick(box: number): Generator<Reference, boolean> {
    const at = BOXES[box];
    const face = at[0] - BOX_HALF[0];
    yield* this.drive([face - STANDOFF.pick, at[1], 0], 'Driving to the stack');
    const others = this.remaining.filter((b) => b !== box).map((b) => ({ center: BOXES[b], half: BOX_HALF }));
    const target: Obstacle = { center: at, half: BOX_HALF };
    yield* this.reach(levelPose([face - NEAR, at[1], at[2]], 0), [...others, target, PALLET], 'Reaching for a box');

    this.status = 'Approaching the box with base and arm together';
    yield this.straight([NEAR + 0.04, 0, 0], 0.12, () => this.touching(box));
    if (!this.touching(box)) {
      this.misses++;
      this.status = 'Missed the box. Backing off to try again';
      yield this.straight([-NEAR, 0, 0], 0.2);
      yield* this.reach(null, [], 'Backing off');
      return false;
    }
    this.grip(box);
    this.status = 'Lifting';
    yield this.straight([0, 0, 0.05], 0.15);
    yield this.straight([-0.42, 0, 0], 0.35);
    yield* this.reach(null, [...others, PALLET], 'Folding the arm with the box');
    return true;
  }

  private *place(box: number): Generator<Reference> {
    const padX = BELT.x + BOX_HALF[0];
    yield* this.drive([padX + STANDOFF.place, BELT.placeY, Math.PI], 'Carrying the box to the conveyor');
    const z = BELT.top + BOX_HALF[2];
    yield* this.reach(levelPose([padX, BELT.placeY, z + 0.15], Math.PI), [CONVEYOR, ...ARCH], 'Reaching under the scanner');
    this.status = 'Lowering the box';
    yield this.straight([0, 0, -0.17], 0.12, () => this.boxPosition(box)[2] < z + 0.004);
    this.data.eq_active[box] = 0;
    this.held = -1;
    this.delivered++;
    yield this.straight([0.25, 0, 0], 0.3);
    yield* this.reach(null, [CONVEYOR, ...ARCH], 'Folding the arm');
  }

  /* ---------- Motions ---------- */

  private hold(seconds: number): Reference {
    const q = this.reference.q.slice();
    return (t) => ({ q, qd: zeros(), qdd: zeros(), done: t >= seconds });
  }

  /** Plans a floor path with A*, then follows it while turning to the goal heading. */
  private *drive(goal: number[], status: string): Generator<Reference> {
    this.status = status;
    this.view.tree = [];
    this.view.rawPath = [];
    this.view.armPath = [];
    const from = this.reference.q.slice(0, BASE);
    const path = planBase(from, goal, [PALLET, RACK, CONVEYOR], ROOM, ROBOT_RADIUS) ?? [[from[0], from[1]], [goal[0], goal[1]]];
    this.view.basePath = path as [number, number][];

    // Turn steadily along the way.
    const total = Math.max(1e-6, pathLength(path));
    const turn = wrap(goal[2] - from[2]);
    let along = 0;
    const arm = this.reference.q.slice(BASE);
    const points = path.map((p, i) => {
      if (i) along += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]);
      return [p[0], p[1], from[2] + (turn * along) / total, ...arm];
    });
    yield this.follow(resample(points, Math.max(3, Math.ceil(total / 0.3))));
  }

  /** Plans the arm to a gripper pose (or folded), optimizes the path, and follows it. */
  private *reach(goal: Frame | null, obstacles: Obstacle[], status: string): Generator<Reference> {
    this.status = status;
    const base = this.reference.q.slice(0, BASE);
    const start = this.reference.q.slice(BASE);
    const scene = new ArmScene(base, [...obstacles, RACK], this.held >= 0 ? BOX_HALF : undefined);
    const seeds = [TUCK, [0, -1.2, 2, -0.8, 0, 0], [0, -0.6, 1.4, -0.8, 0, 0], start];
    const target = goal
      ? seeds.map((s) => armIK(base, s, goal)).filter((q): q is number[] => q !== null && scene.free(q)).sort((a, b) => gap(a, start) - gap(b, start))[0]
      : TUCK;
    if (!target) throw new Error(`no arm pose found: ${status}`);

    const found = rrtConnect(scene, start, target, this.rng);
    const raw = found?.path ?? [start, target];
    const short = found ? shortcut(scene, raw, this.rng) : raw;
    const smooth = found ? optimize(scene, short) : raw;
    const time = (p: number[][]) => new Trajectory(p, vmax.slice(BASE), amax.slice(BASE)).duration;
    const tightest = (p: number[][]) => Math.min(...p.slice(1, -1).map((q) => scene.clearance(q)));
    // The planner's path has sharp corners, so it's timed one straight piece at a time.
    const rawTime = raw.slice(1).reduce((s, q, i) => s + time([raw[i], q]), 0);
    this.plans.push({ nodes: found?.nodes ?? 0, rawLength: pathLength(raw), length: pathLength(smooth), rawTime, time: time(smooth), clearance: tightest(smooth), rawClearance: tightest(raw) });

    const tool = (q: number[]) => toolPose([...base, ...q]).p;
    this.view.tree = found?.tree ?? [];
    this.view.rawPath = evenly(raw, 0.1).map(tool);
    this.view.armPath = evenly(smooth, 0.1).map(tool);
    if (this.options.optimizePaths) yield this.follow(smooth.map((q) => [...base, ...q]));
    else for (let i = 1; i < raw.length; i++) yield this.follow([raw[i - 1], raw[i]].map((q) => [...base, ...q]));
  }

  private follow(points: number[][]): Reference {
    const trajectory = new Trajectory(points, vmax, amax);
    return (t) => ({ ...trajectory.at(t), done: t >= trajectory.duration });
  }

  /** Moves the gripper in a straight line with the base and arm together. */
  private straight(offset: Vec3, speed: number, stop?: () => boolean): Reference {
    const q = this.reference.q.slice();
    const start = toolPose(q);
    const length = Math.hypot(...offset);
    const T = Math.max(0.4, (1.875 * length) / speed); // minimum-jerk profile peaks at 1.875 times the average
    const ease = JOINTS.map((_, i) => (i < 2 ? 0.25 : i === 2 ? 0.05 : 1));
    const rest = [0, 0, 0, 0, -1.2, 2, -0.8, 0, 0];
    let last = 0;
    let qd = zeros();
    return (t) => {
      const dt = t - last;
      last = t;
      const u = Math.min(1, t / T);
      const s = u ** 3 * (10 - 15 * u + 6 * u * u);
      const sd = (30 * u * u * (1 - u) ** 2) / T;
      const goal: Frame = { p: start.p.map((v, i) => v + s * offset[i]) as Vec3, R: start.R };
      const twist = poseError(toolPose(q), goal).map((e, i) => 10 * e + (i < 3 ? sd * offset[i] : 0));
      const next = wholeBodyVelocity(q, twist, ease, rest);
      const fade = Math.min(1, t / 0.2, Math.max(0, (T - t) / 0.2)); // ease the leftover motion in and out
      const pulled = wholeBodyVelocity(q, twist, ease, q);
      const blended = next.map((v, i) => pulled[i] + fade * (v - pulled[i]));
      const qdd = dt > 0 ? blended.map((v, i) => Math.max(-amax[i], Math.min(amax[i], (v - qd[i]) / dt))) : zeros();
      qd = blended;
      for (let i = 0; i < DOF; i++) q[i] += qd[i] * dt;
      const done = u >= 1 || Boolean(stop?.());
      return { q: q.slice(), qd: done ? zeros() : qd, qdd: done ? zeros() : qdd, done };
    };
  }

  /* ---------- Gripper, belt, and boxes ---------- */

  /** Whether the suction pad is against the box. */
  touching(box: number): boolean {
    const contacts = this.data.contact; // a copy, freed below
    let hit = false;
    for (let i = 0; i < contacts.size() && !hit; i++) {
      const c = contacts.get(i);
      const pair = [c.geom1, c.geom2];
      hit = pair.includes(this.ids.pad) && pair.includes(this.ids.geom[box]);
      c.delete();
    }
    contacts.delete();
    return hit;
  }

  /** Turns suction on: a weld that holds the box exactly where the pad met it. */
  private grip(box: number) {
    const tool = this.model.body('wrist_roll').id;
    const body = this.ids.box[box];
    const { xpos, xmat, xquat } = this.data;
    const d = [0, 1, 2].map((k) => xpos[3 * body + k] - xpos[3 * tool + k]);
    const local = [0, 1, 2].map((k) => d[0] * xmat[9 * tool + k] + d[1] * xmat[9 * tool + 3 + k] + d[2] * xmat[9 * tool + 6 + k]);
    const a = Array.from(xquat.subarray(4 * tool, 4 * tool + 4) as Float64Array);
    const b = Array.from(xquat.subarray(4 * body, 4 * body + 4) as Float64Array);
    const quat = [ // conjugate(a) * b
      a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
      a[0] * b[1] - a[1] * b[0] - a[2] * b[3] + a[3] * b[2],
      a[0] * b[2] + a[1] * b[3] - a[2] * b[0] - a[3] * b[1],
      a[0] * b[3] - a[1] * b[2] + a[2] * b[1] - a[3] * b[0],
    ];
    const stride = this.model.eq_data.length / this.model.neq; // depends on the MuJoCo version
    [0, 0, 0, ...local, ...quat, 1].forEach((v, i) => (this.model.eq_data[stride * box + i] = v));
    this.data.eq_active[box] = 1;
    this.held = box;
  }

  private moveBelt() {
    for (let i = 0; i < BOXES.length; i++) {
      if (i === this.held) continue;
      const [x, y, z] = this.boxPosition(i);
      if (Math.abs(x - BELT.x) > 0.4 || z > BELT.top + BOX_HALF[2] + 0.01 || z < BELT.top) continue;
      const v = DOF + 6 * i;
      this.data.qvel[v + 1] = BELT.speed;
      if (y > BELT.to - 0.2) this.putBox(i, [20 + i, 0, BOX_HALF[2]]); // off the end, out of sight
    }
  }

  private putBox(i: number, p: Vec3) {
    const at = DOF + 7 * i;
    [...p, 1, 0, 0, 0].forEach((v, k) => (this.data.qpos[at + k] = v));
    for (let k = 0; k < 6; k++) this.data.qvel[DOF + 6 * i + k] = 0;
  }

  private restock() {
    BOXES.forEach((p, i) => this.putBox(i, p));
    this.remaining = BOXES.map((_, i) => i);
  }
}

const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

/** Adds points so no two are farther apart than `step`. */
function evenly(path: number[][], step: number): number[][] {
  return path.flatMap((p, i) => {
    if (!i) return [p];
    const from = path[i - 1];
    const n = Math.max(1, Math.ceil(gap(p, from) / step));
    return Array.from({ length: n }, (_, k) => from.map((v, d) => v + ((p[d] - v) * (k + 1)) / n));
  });
}
