/**
 * The whole system in MuJoCo: a robot that finds its way around a warehouse, looks
 * for boxes, picks them off a stack, weighs them, and places them on a conveyor.
 * Boxes differ in size, weight, and cardboard, and can slip off. Runs the same in
 * the browser and in the Node tests.
 */
import { makeRng, type Rng } from '../portfolio/random.ts';
import { BaseEKF, wrap } from './ekf.ts';
import { coverage, safeAcceleration, suctionLoad } from './gripper.ts';
import { armIK, frames, jacobian, levelPose, poseError, toolPose, transform, wholeBodyVelocity, type Frame } from './kinematics.ts';
import { ARCH, BELT, CONVEYOR, MARKERS, PALLET, RACK, ROOM, TIMESTEP, TYPICAL, buildModel, makeBoxes, plannedStack, stack, type Box } from './model.ts';
import { CAMERA, RAYS, findBoxes, noisyDepth, type Detection } from './perception.ts';
import { ArmScene, boxDistance, planBase, rrtConnect, shortcut, type Obstacle } from './planning.ts';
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
  /** Find boxes with the camera, or trust the planned stacking pattern. */
  useCamera: boolean;
  /** Weigh each box and move heavy ones gently, or treat every box as typical. */
  weighBoxes: boolean;
  /** Strength of the vacuum, where 1 is a healthy pump. */
  vacuum: number;
}

export type Phase = 'Look' | 'Drive' | 'Reach' | 'Grab' | 'Carry' | 'Place' | 'Stopped';
export interface LogEntry { time: number; text: string; level: 'info' | 'warning' | 'problem' }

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
const LOOKOUT = [1.45, 0, 0]; // where the whole stack is in view
const TRIES = 3; // grabs before asking for help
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
  /** The boxes as they really are. The robot doesn't get to read this. */
  readonly boxes: Box[];
  /** What the camera found last. */
  detections: Detection[] = [];
  /** Camera points on those boxes, for drawing. */
  cloud: Vec3[] = [];
  readonly log: LogEntry[] = [];
  phase: Phase = 'Drive';
  status = '';
  delivered = 0;
  misses = 0;
  dropped = 0;
  /** Boxes a person had to take away: dropped, too heavy, or never grabbed. */
  assisted = 0;
  held = -1;
  /** Weight on the gripper, worked out from the joint torques, in kg. */
  load = 0;
  /** Weight the controller is carrying for, in kg. */
  payload = 0;
  /** Share of the suction in use. The box comes off above 1. */
  suction = 0;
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
  private remaining: number[];
  private heldHalf: Vec3 = TYPICAL.half;
  private seal = 1;
  private slipping = 0;
  private boxVelocity = [0, 0, 0];
  private boxAcceleration = [0, 0, 0];
  private gentle = 1; // share of the usual acceleration
  private lost = 0; // the box dropped last

  constructor(mj: Mujoco, options: Partial<Options> = {}, seed = 1) {
    this.mj = mj;
    this.options = { modelBased: true, useMarkers: true, optimizePaths: true, useCamera: true, weighBoxes: true, vacuum: 1, ...options };
    this.rng = makeRng(seed);
    this.boxes = makeBoxes(this.rng);
    this.remaining = this.boxes.map((_, i) => i);
    this.model = mj.MjModel.from_xml_string(buildModel(this.boxes, stack(this.boxes, this.rng)));
    this.data = new mj.MjData(this.model);
    this.mulIn = new Array(this.model.nv).fill(0);
    this.mulOut = new mj.DoubleBuffer(this.model.nv);
    this.ids = {
      box: this.boxes.map((_, i) => this.model.body(`box${i}`).id),
      geom: this.boxes.map((_, i) => this.model.geom(`box${i}`).id),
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
  /** Three standard deviations of the base position, in meters. */
  positionBound() {
    const [[a, b], [, c]] = this.ekf.P;
    return 3 * Math.sqrt((a + c) / 2 + Math.hypot((a - c) / 2, b));
  }
  /** Centers and sizes of the spheres that stand in for the arm and its box. */
  collisionSpheres(): { p: Vec3; r: number }[] {
    const fs = frames(this.believed);
    const scene = new ArmScene([0, 0, 0], [], this.held >= 0 ? this.heldHalf : undefined);
    return scene.spheres.map(([joint, at, r]) => ({ p: transform(fs[joint], at), r }));
  }
  /** Share of each joint's torque limit in use, from 0 to 1. */
  jointLoad(): number[] {
    return JOINTS.map((j, i) => Math.abs(this.data.ctrl[i]) / j.maxForce);
  }
  boxesPerHour() {
    return this.time > 0 ? (3600 * this.delivered) / this.time : 0;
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
    if (this.held >= 0) this.feelBox();
  }

  private say(text: string, level: LogEntry['level'] = 'info') {
    this.log.push({ time: this.time, text, level });
    if (this.log.length > 200) this.log.shift();
  }
  private enter(phase: Phase, status: string) {
    this.phase = phase;
    this.status = status;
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
        const J = jacobian(fs, transform(fs[DOF - 1], [TOOL[0] + this.heldHalf[0], 0, 0]));
        const force = [0, 1, 2].map((r) => this.payload * (J[r].reduce((s, v, i) => s + v * want[i], 0) + (r === 2 ? GRAVITY : 0)));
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
    for (let tries = 0; ; ) {
      yield* this.drive(LOOKOUT, 'Driving to the stack');
      yield* this.look();
      const target = this.choose();
      if (!target) {
        if (this.remaining.length) yield* this.askForHelp("Boxes left that the camera can't make out");
        this.enter('Stopped', 'All boxes moved. Restocking');
        this.say('Stack finished. New boxes arriving');
        yield this.hold(3);
        this.restock();
        continue;
      }
      const missed = this.misses;
      const picked = yield* this.pick(target);
      if (this.misses === missed) tries = 0;
      if (picked) yield* this.place();
      else if (this.misses > missed && ++tries >= TRIES) {
        tries = 0;
        yield* this.askForHelp(`No grip after ${TRIES} tries`, target.center);
      }
    }
  }

  /** Takes a depth image and finds the boxes in it. */
  private *look(): Generator<Reference> {
    this.enter('Look', 'Looking for boxes');
    yield this.hold(0.4);
    if (!this.options.useCamera) {
      const half = TYPICAL.half;
      this.detections = plannedStack(this.remaining.length).map(({ p, yaw }) => ({ center: p, half, yaw, face: [p[0] - half[0], p[1], p[2]], topVisible: true }));
      return;
    }
    const turret = 3; // joint index
    const body = this.model.body('turret').id;
    const from: Frame = { p: Array.from(this.data.xpos.subarray(3 * body, 3 * body + 3)) as Vec3, R: Array.from(this.data.xmat.subarray(9 * body, 9 * body + 9)) };
    const origin = transform(from, CAMERA.at);
    const rays = RAYS.flatMap((v) => transform({ p: [0, 0, 0], R: from.R }, v));
    const ids = new this.mj.IntBuffer(RAYS.length);
    const depth = new this.mj.DoubleBuffer(RAYS.length);
    this.mj.mj_multiRay(this.model, this.data, origin, rays, null, true, -1, ids, depth, null, RAYS.length, 10);
    const label = Array.from(ids.GetView() as Int32Array, (g) => this.ids.geom.indexOf(g));
    const image = Array.from(depth.GetView() as Float64Array, (d) => noisyDepth(d, this.rng));
    ids.delete();
    depth.delete();
    const seen = findBoxes(image, label, frames(this.believed)[turret], this.rng);
    this.cloud = seen.cloud;
    this.detections = seen.boxes.filter((b) => Math.abs(b.center[0] - PALLET.center[0]) < 0.5);
    this.say(`Found ${this.detections.length} ${this.detections.length === 1 ? 'box' : 'boxes'}`);
  }

  /** The highest box whose top is in view, so nothing is resting on it. */
  private choose(): Detection | undefined {
    const top = (b: Detection) => b.center[2] + b.half[2];
    return this.detections.filter((b) => b.topVisible).sort((a, b) => top(b) - top(a))[0];
  }

  private *pick(target: Detection): Generator<Reference, boolean> {
    const { face, yaw, half, center } = target;
    const heading = [Math.cos(yaw), Math.sin(yaw)];
    const back = (d: number): Vec3 => [face[0] - d * heading[0], face[1] - d * heading[1], face[2]];
    const [x, y] = back(STANDOFF.pick);
    yield* this.drive([x, y, 0], 'Lining up with a box');
    const others = this.detections.filter((b) => b !== target);
    yield* this.reach(levelPose(back(NEAR), yaw), [...others, { center, half, yaw }], 'Reach', 'Reaching for a box');

    this.enter('Grab', 'Approaching with base and arm together');
    const forward = NEAR + 0.04;
    yield this.straight([forward * heading[0], forward * heading[1], 0], 0.12, () => this.touching() >= 0);
    const box = this.touching();
    if (box < 0) {
      this.misses++;
      this.say('Missed the box. Backing off to look again', 'warning');
      this.status = 'Missed the box';
      yield this.straight([-NEAR * heading[0], -NEAR * heading[1], 0], 0.2);
      yield* this.reach(null, [], 'Reach', 'Folding the arm');
      return false;
    }
    this.heldHalf = half;
    this.payload = this.load = TYPICAL.mass;
    this.grip(box);
    this.detections = others;
    this.cloud = this.cloud.filter((p) => boxDistance({ center, half, yaw }, p).d > 0.01);
    this.status = 'Lifting';
    yield this.straight([0, 0, 0.05], 0.15);
    if (this.held < 0) return yield* this.recover();

    if (this.options.weighBoxes) {
      // Hold still and weigh the box, then decide how hard it can be moved.
      this.status = 'Weighing the box';
      yield this.hold(0.5);
      if (this.held < 0) return yield* this.recover();
      this.payload = this.load;
      const vacuum = this.seal + 0.02 * this.rng.normal(); // from the pressure sensor
      const safe = safeAcceleration(this.payload, half[0], vacuum);
      if (safe < 0.4) {
        this.status = 'Too heavy for this seal. Putting it back';
        this.say(`${this.payload.toFixed(1)} kg is too heavy for a ${Math.round(100 * vacuum)}% seal. Putting it back`, 'warning');
        yield this.straight([0, 0, -0.055], 0.1);
        this.letGo();
        yield this.straight([-NEAR * heading[0], -NEAR * heading[1], 0], 0.3);
        yield* this.reach(null, [], 'Reach', 'Folding the arm');
        yield* this.askForHelp('Box needs a person', center);
        return false;
      }
      this.gentle = Math.min(1, Math.max(0.25, safe / 4));
      this.say(`Weighed ${this.payload.toFixed(1)} kg. ${this.gentle < 1 ? `Moving at ${Math.round(100 * this.gentle)}% acceleration` : 'Full speed'}`);
    } else this.say('Box gripped');

    yield this.straight([-0.42 * heading[0], -0.42 * heading[1], 0], 0.35 * Math.sqrt(this.gentle));
    if (this.held < 0) return yield* this.recover();
    yield* this.reach(null, others, 'Carry', 'Folding the arm with the box');
    if (this.held < 0) return yield* this.recover();
    return true;
  }

  private *place(): Generator<Reference> {
    const half = this.heldHalf;
    const box = this.held;
    const padX = BELT.x + half[0];
    yield* this.drive([padX + STANDOFF.place, BELT.placeY, Math.PI], 'Carrying the box to the conveyor', 'Carry');
    if (this.held < 0) return void (yield* this.recover());
    const z = BELT.top + half[2];
    yield* this.reach(levelPose([padX, BELT.placeY, z + 0.13], Math.PI), [], 'Place', 'Reaching under the scanner');
    if (this.held < 0) return void (yield* this.recover());
    // Lower until the belt takes the weight.
    this.status = 'Lowering the box';
    const full = this.load;
    yield this.straight([0, 0, -0.18], 0.12, () => this.load < 0.5 * full);
    if (this.held < 0) return void (yield* this.recover());
    this.letGo();
    const [x, , bottom] = this.boxPosition(box);
    if (Math.abs(x - BELT.x) < BELT.half && bottom > BELT.top) {
      this.delivered++;
      this.say(`Box ${this.delivered} delivered`);
    }
    this.remaining = this.remaining.filter((b) => b !== box);
    yield this.straight([0.25, 0, 0], 0.3);
    yield* this.reach(null, [], 'Place', 'Folding the arm');
  }

  /** After a box falls: stop, fold the arm, and have the box cleared away. */
  private *recover(): Generator<Reference, false> {
    yield* this.reach(null, [], 'Stopped', 'Dropped the box. Folding the arm');
    yield* this.askForHelp('Box on the floor', this.boxPosition(this.lost));
    return false;
  }

  /** Waits for a person to take away the box nearest to a place. */
  private *askForHelp(why: string, near: Vec3 = PALLET.center): Generator<Reference> {
    this.enter('Stopped', `${why}. Waiting for a person`);
    this.say(`${why}. Asked for help`, 'problem');
    yield this.hold(6);
    const away = (i: number) => gap(this.boxPosition(i), near);
    const box = this.remaining.slice().sort((a, b) => away(a) - away(b))[0];
    this.assisted++;
    this.remaining = this.remaining.filter((b) => b !== box);
    this.putBox(box, [20 + box, 0, 0.2]);
    this.say('Cleared. Carrying on');
  }

  /* ---------- Motions ---------- */

  private hold(seconds: number): Reference {
    const q = this.reference.q.slice();
    return (t) => ({ q, qd: zeros(), qdd: zeros(), done: t >= seconds });
  }

  /** Plans a floor path with A*, then follows it while turning to the goal heading. */
  private *drive(goal: number[], status: string, phase: Phase = 'Drive'): Generator<Reference> {
    this.enter(phase, status);
    this.view.tree = [];
    this.view.rawPath = [];
    this.view.armPath = [];
    const from = this.reference.q.slice(0, BASE);
    const path = planBase(from, goal, [PALLET, RACK, CONVEYOR], ROOM, ROBOT_RADIUS) ?? planBase(from, goal, [PALLET, RACK, CONVEYOR], ROOM, ROBOT_RADIUS - 0.1) ?? [[from[0], from[1]], [goal[0], goal[1]]];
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
  private *reach(goal: Frame | null, boxes: Obstacle[], phase: Phase, status: string): Generator<Reference> {
    this.enter(phase, status);
    const base = this.reference.q.slice(0, BASE);
    const start = this.reference.q.slice(BASE);
    const fixed = [PALLET, CONVEYOR, RACK, ...ARCH].filter((o) => boxDistance(o, [base[0], base[1], o.center[2]]).d < 2);
    const scene = new ArmScene(base, [...boxes, ...fixed], this.held >= 0 ? this.heldHalf : undefined);
    const seeds = [TUCK, [0, -1.2, 2, -0.8, 0, 0], [0, -0.6, 1.4, -0.8, 0, 0], start];
    const target = goal
      ? seeds.map((s) => armIK(base, s, goal)).filter((q): q is number[] => q !== null && scene.free(q)).sort((a, b) => gap(a, start) - gap(b, start))[0]
      : TUCK;
    if (!target) return this.say('No safe arm pose there', 'warning');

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
    else for (let i = 1, had = this.held; i < raw.length && this.held === had; i++) yield this.follow([raw[i - 1], raw[i]].map((q) => [...base, ...q]));
  }

  /** Stops every joint as quickly as its limits allow. */
  private brake(): Reference {
    const { q, qd } = this.reference;
    const from = q.slice();
    const speed = qd.slice();
    const stop = speed.map((v, i) => Math.abs(v) / (2 * amax[i]));
    return (t) => ({
      q: from.map((v, i) => v + speed[i] * (Math.min(t, stop[i]) - (stop[i] ? Math.min(t, stop[i]) ** 2 / (2 * stop[i]) : 0))),
      qd: speed.map((v, i) => (t < stop[i] ? v * (1 - t / stop[i]) : 0)),
      qdd: speed.map((v, i) => (t < stop[i] ? -v / stop[i] : 0)),
      done: t >= Math.max(0.3, ...stop),
    });
  }

  private follow(points: number[][]): Reference {
    const ease = this.held >= 0 ? this.gentle : 1;
    const trajectory = new Trajectory(points, vmax.map((v) => v * Math.sqrt(ease)), amax.map((a) => a * ease));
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

  /** The box the suction pad is against, or -1. */
  touching(): number {
    const contacts = this.data.contact; // a copy, freed below
    let hit = -1;
    for (let i = 0; i < contacts.size() && hit < 0; i++) {
      const c = contacts.get(i);
      if (c.geom1 === this.ids.pad || c.geom2 === this.ids.pad) hit = this.ids.geom.indexOf(c.geom1 === this.ids.pad ? c.geom2 : c.geom1);
      c.delete();
    }
    contacts.delete();
    return hit;
  }

  private tool(): Frame {
    const id = this.model.body('wrist_roll').id;
    const R = Array.from(this.data.xmat.subarray(9 * id, 9 * id + 9) as Float64Array);
    return { p: transform({ p: Array.from(this.data.xpos.subarray(3 * id, 3 * id + 3)) as Vec3, R }, TOOL), R };
  }

  /** While holding a box: how close it is to slipping off, and what it weighs. */
  private feelBox() {
    const box = this.held;
    const v = DOF + 6 * box;
    const tool = this.tool();
    for (let k = 0; k < 3; k++) {
      const now = this.data.qvel[v + k];
      this.boxAcceleration[k] += 0.1 * ((now - this.boxVelocity[k]) / TIMESTEP - this.boxAcceleration[k]);
      this.boxVelocity[k] = now;
    }
    const { half, mass } = this.boxes[box];
    const need = this.boxAcceleration.map((a, k) => mass * (a + (k === 2 ? GRAVITY : 0)));
    // The same force in the gripper's frame.
    const force = [0, 1, 2].map((k) => need[0] * tool.R[k] + need[1] * tool.R[3 + k] + need[2] * tool.R[6 + k]) as Vec3;
    const resting = this.status === 'Lifting' || this.status === 'Lowering the box';
    this.suction = suctionLoad(force, half[0], this.seal) * (resting ? Math.min(1, Math.max(0, this.load / mass)) : 1);
    this.slipping = this.suction > 1 ? this.slipping + TIMESTEP : 0;
    if (this.slipping > 0.05) {
      this.lost = box;
      this.dropped++;
      this.say('Box slipped off the gripper', 'problem');
      this.letGo();
      this.enter('Stopped', 'Dropped the box');
      this.current = this.brake();
      this.started = this.time;
      return;
    }

    // [region weigh]
    // Torque left over once the robot's own motion is accounted for must come from
    // the box. Compare it with the torque 1 kg would cause.
    if (this.steps % 5) return;
    const { qacc, qfrc_bias, qfrc_passive, ctrl } = this.data;
    for (let i = 0; i < DOF; i++) this.mulIn[i] = qacc[i];
    for (let i = DOF; i < this.mulIn.length; i++) this.mulIn[i] = 0;
    this.mj.mj_mulM(this.model, this.data, this.mulOut, this.mulIn);
    const Ma = this.mulOut.GetView();
    const fs = frames(this.believed);
    const J = jacobian(fs, transform(fs[DOF - 1], [TOOL[0] + this.heldHalf[0], 0, 0]));
    const lift = [0, 1, 2].map((r) => J[r].reduce((s, j, i) => s + j * qacc[i], 0) + (r === 2 ? GRAVITY : 0));
    let match = 0;
    let size = 1e-6;
    for (let i = BASE; i < DOF; i++) {
      const extra = ctrl[i] + qfrc_passive[i] - Ma[i] - qfrc_bias[i] + 1.5 * this.rng.normal(); // sensor noise
      const perKg = J[0][i] * lift[0] + J[1][i] * lift[1] + J[2][i] * lift[2];
      match += perKg * extra;
      size += perKg * perKg;
    }
    this.load += 0.08 * (match / size - this.load);
    // [endregion]
  }

  private letGo() {
    if (this.held >= 0) this.data.eq_active[this.held] = 0;
    this.held = -1;
    this.load = this.payload = this.suction = this.slipping = 0;
    this.gentle = 1;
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
    const at = this.boxPosition(box);
    const { half, seal } = this.boxes[box];
    const pose = this.tool();
    this.seal = Math.max(0.05, this.options.vacuum * seal * coverage((p) => transform(pose, p), { center: at, half, yaw: 2 * Math.atan2(b[3], b[0]) }));
    this.boxVelocity = [0, 0, 0];
    this.boxAcceleration = [0, 0, 0];
  }

  private moveBelt() {
    for (let i = 0; i < this.boxes.length; i++) {
      if (i === this.held) continue;
      const [x, y, z] = this.boxPosition(i);
      if (Math.abs(x - BELT.x) > 0.4 || z > BELT.top + this.boxes[i].half[2] + 0.01 || z < BELT.top) continue;
      const v = DOF + 6 * i;
      this.data.qvel[v + 1] = BELT.speed;
      if (y > BELT.to - 0.2) this.putBox(i, [20 + i, 0, 0.2]); // off the end, out of sight
    }
  }

  private putBox(i: number, p: Vec3, yaw = 0) {
    const at = DOF + 7 * i;
    [...p, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2)].forEach((v, k) => (this.data.qpos[at + k] = v));
    for (let k = 0; k < 6; k++) this.data.qvel[DOF + 6 * i + k] = 0;
  }

  /** Brings the same boxes back, stacked in a new order. */
  private restock() {
    const order = this.boxes.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.uniform() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    stack(this.boxes, this.rng, order).forEach(({ p, yaw }, i) => this.putBox(i, p, yaw));
    this.remaining = order.sort((a, b) => a - b);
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
