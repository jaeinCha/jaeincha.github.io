/** Builds the MuJoCo model (MJCF) of the robot and the warehouse from robot.ts. */
import { BASE_HALF, BASE_Z, JOINTS, TOOL, type Vec3 } from './robot.ts';
import type { Obstacle } from './planning.ts';
import type { Rng } from '../portfolio/random.ts';

export const TIMESTEP = 0.002;
export const ROOM = { x: 4, y: 3 };
/** What the robot assumes about a box before it looks or weighs. */
export const TYPICAL = { half: [0.165, 0.175, 0.135] as Vec3, mass: 8 };
const PALLET_TOP = 0.12;
const STACK_X = 3.35;
const TOWERS = [-0.22, 0.22];
export const ROWS = 3;

export interface Box { half: Vec3; mass: number; /** Vacuum kept by this cardboard, 0 to 1. */ seal: number }

/** Six boxes of different sizes, weights, and cardboard. */
export function makeBoxes(rng: Rng): Box[] {
  const between = (a: number, b: number) => a + rng.uniform() * (b - a);
  return Array.from({ length: ROWS * TOWERS.length }, () => ({
    half: [between(0.14, 0.18), between(0.15, 0.195), between(0.125, 0.145)],
    mass: between(3, 13),
    seal: between(0.6, 1),
  }));
}

export interface Placed { p: Vec3; yaw: number }

/** Stacks boxes in two towers, a little out of line. Box 0 and 1 are at the bottom. */
export function stack(boxes: Box[], rng: Rng, order = boxes.map((_, i) => i)): Placed[] {
  const tops = TOWERS.map(() => PALLET_TOP);
  const out: Placed[] = [];
  order.forEach((box, k) => {
    const t = k % TOWERS.length;
    const h = boxes[box].half[2];
    const off = (r: number) => (2 * rng.uniform() - 1) * r;
    out[box] = { p: [STACK_X + off(0.03), TOWERS[t] + off(0.008), tops[t] + h + 0.0005], yaw: off(0.05) };
    tops[t] += 2 * h;
  });
  return out;
}

/** Where boxes would be if every one were typical and stacked perfectly, next to pick first. */
export const plannedStack = (left: number): Placed[] =>
  Array.from({ length: left }, (_, k) => ({ p: [STACK_X, TOWERS[k % 2], PALLET_TOP + TYPICAL.half[2] * (1 + 2 * Math.floor(k / 2))] as Vec3, yaw: 0 })).reverse();
export const BELT = { x: -3.3, top: 0.55, half: 0.3, from: -2.6, to: 2.6, placeY: -1.2, speed: 0.35 };
/** Fixed things to plan around. */
export const PALLET: Obstacle = { center: [STACK_X, 0, PALLET_TOP / 2], half: [0.25, 0.5, PALLET_TOP / 2] };
export const RACK: Obstacle = { center: [0, 0, 0.7], half: [0.3, 0.95, 0.7] };
export const CONVEYOR: Obstacle = { center: [BELT.x, (BELT.from + BELT.to) / 2, BELT.top / 2], half: [BELT.half, (BELT.to - BELT.from) / 2, BELT.top / 2] };

/** A barcode scanner arch over the belt. The arm has to reach under its beam. */
export const ARCH: Obstacle[] = [
  { center: [-3, BELT.placeY, 1.22], half: [0.05, 0.75, 0.1] },
  { center: [-3, BELT.placeY - 0.7, 0.835], half: [0.05, 0.05, 0.285] },
  { center: [-3, BELT.placeY + 0.7, 0.835], half: [0.05, 0.05, 0.285] },
];

/** Markers on the walls for localization. */
export const MARKERS: [number, number][] = [[-2, -3], [2, -3], [-2, 3], [2, 3], [4, -1.8], [4, 1.8], [-4, -1.8], [-4, 1.8]];

const v = (a: ArrayLike<number>) => Array.from(a).join(' ');
const AXES = ['1 0 0', '0 1 0', '0 0 1'];
const SHELL = '.93 .94 .95 1';
const DARK = '.16 .18 .21 1';
const BLUE = '.14 .35 .66 1';

/** Geoms for each joint's link. Names starting with "look" are only for show. */
const LINKS: Record<string, string> = {
  base_yaw: `
    <geom name="base" type="box" pos="0 0 ${BASE_Z}" size="${v(BASE_HALF)}" mass="180" rgba="${SHELL}"/>
    <geom name="look_stripe" type="box" pos="0 0 ${BASE_Z - 0.05}" size=".455 .355 .025" rgba="${BLUE}"/>
    ${[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b], i) => `<geom name="look_wheel${i}" type="cylinder" pos="${a * 0.31} ${b * 0.33} .1" euler="90 0 0" size=".1 .045" rgba="${DARK}"/>`).join('')}
    <geom name="look_lidar" type="cylinder" pos=".36 .24 .35" size=".045 .03" rgba="${DARK}"/>`,
  turret: `
    <geom name="turret" type="cylinder" pos="0 0 .05" size=".2 .06" mass="25" rgba="${DARK}"/>
    <geom name="column" type="box" pos="0 0 .2" size=".1 .09 .12" mass="15" rgba="${SHELL}"/>
    <geom name="look_mast" type="cylinder" pos="-.1 .24 .69" size=".028 .64" rgba="${DARK}"/>
    <geom name="look_mast_foot" type="box" pos="-.08 .17 .08" size=".05 .1 .03" rgba="${DARK}"/>
    <geom name="look_camera" type="box" pos="-.07 .24 1.35" size=".045 .11 .035" rgba="${SHELL}"/>
    <geom name="look_lens" type="box" pos="-.022 .24 1.35" size=".004 .085 .018" rgba="${BLUE}"/>`,
  shoulder: `
    <geom name="look_shoulder" type="cylinder" euler="90 0 0" size=".105 .115" rgba="${DARK}"/>
    <geom name="upper" type="capsule" fromto=".08 0 0 .67 0 0" size=".08" mass="14" rgba="${SHELL}"/>
    <geom name="look_upper" type="box" pos=".36 0 0" size=".16 .083 .03" rgba="${BLUE}"/>`,
  elbow: `
    <geom name="look_elbow" type="cylinder" euler="90 0 0" size=".09 .1" rgba="${DARK}"/>
    <geom name="forearm" type="capsule" fromto=".08 0 0 .62 0 0" size=".065" mass="8" rgba="${SHELL}"/>`,
  wrist_pitch: `
    <geom name="wrist" type="cylinder" euler="90 0 0" size=".065 .075" mass="2.5" rgba="${DARK}"/>`,
  wrist_yaw: `
    <geom name="wrist2" type="cylinder" size=".055 .06" mass="1.5" rgba="${SHELL}"/>`,
  wrist_roll: `
    <geom name="flange" type="cylinder" pos=".06 0 0" euler="0 90 0" size=".05 .05" mass="1" rgba="${DARK}"/>
    <geom name="plate" type="box" pos=".12 0 0" size=".012 .15 .1" mass="1" rgba="${SHELL}"/>
    <geom name="pad" type="box" pos="${TOOL[0] - 0.014} 0 0" size=".014 .14 .09" mass=".5" rgba="${BLUE}" solref=".01 1"/>
    <site name="tool" pos="${v(TOOL)}" size=".01"/>`,
};

function chain(i: number): string {
  if (i === JOINTS.length) return '';
  const j = JOINTS[i];
  return `<body name="${j.name}" pos="${v(j.offset)}">
    ${LINKS[j.name] ? '' : '<inertial pos="0 0 0" mass=".001" diaginertia=".001 .001 .001"/>'}
    <joint name="${j.name}" type="${j.type}" axis="${AXES[j.axis]}" damping="${i < 3 ? 5 : 1}" armature="${i < 3 ? 0 : 0.1}"/>
    ${LINKS[j.name] ?? ''}
    ${chain(i + 1)}
  </body>`;
}

const obstacle = (name: string, o: Obstacle, rgba: string) => `<geom name="${name}" class="fixed" type="box" pos="${v(o.center)}" size="${v(o.half)}" rgba="${rgba}"/>`;

/** `placed` is where the boxes start. */
export function buildModel(boxes: Box[], placed: Placed[]): string {
  const bodies = boxes.map((box, i) => `<body name="box${i}" pos="${v(placed[i].p)}" euler="0 0 ${(placed[i].yaw * 180) / Math.PI}"><freejoint/>
    <geom name="box${i}" class="box" type="box" size="${v(box.half)}" mass="${box.mass}" rgba=".78 .6 .4 1"/></body>`).join('\n');
  const shelf = (z: number) => `<geom name="look_shelf${z}" type="box" pos="0 0 ${z}" size=".3 .95 .02" rgba="${BLUE}"/>`;
  return `<mujoco model="warehouse mobile manipulator">
  <compiler angle="degree" autolimits="true"/>
  <option timestep="${TIMESTEP}" integrator="implicitfast" cone="elliptic"/>
  <default>
    <geom contype="1" conaffinity="2" friction=".9"/>
    <default class="fixed"><geom contype="2" conaffinity="1"/></default>
    <default class="box"><geom contype="3" conaffinity="3" friction=".8"/></default>
  </default>
  <worldbody>
    <geom name="floor" class="fixed" type="plane" size="${ROOM.x} ${ROOM.y} .1" rgba=".8 .82 .85 1"/>
    ${obstacle('pallet', PALLET, '.62 .46 .3 1')}
    ${obstacle('belt', CONVEYOR, '.22 .24 .27 1')}
    ${ARCH.map((o, i) => obstacle(`arch${i}`, o, i ? DARK : BLUE)).join('')}
    ${obstacle('rack', RACK, '.75 .78 .82 .0')}
    ${[0.12, 0.55, 0.98, 1.38].map(shelf).join('')}
    ${chain(0)}
    ${bodies}
  </worldbody>
  <equality>${boxes.map((_, i) => `<weld name="grip${i}" body1="wrist_roll" body2="box${i}" active="false" solref=".006 1"/>`).join('')}</equality>
  <actuator>${JOINTS.map((j) => `<motor name="${j.name}" joint="${j.name}" ctrlrange="${-j.maxForce} ${j.maxForce}"/>`).join('')}</actuator>
</mujoco>`.replace(/(<geom name="look_)/g, '<geom contype="0" conaffinity="0" mass="0" name="look_');
}
