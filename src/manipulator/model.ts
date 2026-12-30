/** Builds the MuJoCo model (MJCF) of the robot and the warehouse from robot.ts. */
import { BASE_HALF, BASE_Z, JOINTS, TOOL, type Vec3 } from './robot.ts';
import type { Obstacle } from './planning.ts';

export const TIMESTEP = 0.002;
export const ROOM = { x: 4, y: 3 };
export const BOX_HALF: Vec3 = [0.175, 0.2, 0.135];
export const BOX_MASS = 8; // kg
const PALLET_TOP = 0.12;
const STACK_X = 3.35;

/** Boxes in the order they're picked: top row first. */
export const BOXES: Vec3[] = [2, 1, 0].flatMap((row) =>
  [-0.215, 0.215].map((y): Vec3 => [STACK_X, y, PALLET_TOP + BOX_HALF[2] + row * 2 * BOX_HALF[2]]),
);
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
    <geom name="look_mast" type="cylinder" pos="-.1 .24 .52" size=".028 .47" rgba="${DARK}"/>
    <geom name="look_mast_foot" type="box" pos="-.08 .17 .08" size=".05 .1 .03" rgba="${DARK}"/>
    <geom name="look_camera" type="box" pos="-.07 .24 1.02" size=".045 .11 .035" rgba="${SHELL}"/>
    <geom name="look_lens" type="box" pos="-.022 .24 1.02" size=".004 .085 .018" rgba="${BLUE}"/>`,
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

export function buildModel(): string {
  const boxes = BOXES.map((p, i) => `<body name="box${i}" pos="${v(p)}"><freejoint/>
    <geom name="box${i}" class="box" type="box" size="${v(BOX_HALF)}" mass="${BOX_MASS}" rgba=".78 .6 .4 1"/></body>`).join('\n');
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
    ${boxes}
  </worldbody>
  <equality>${BOXES.map((_, i) => `<weld name="grip${i}" body1="wrist_roll" body2="box${i}" active="false" solref=".006 1"/>`).join('')}</equality>
  <actuator>${JOINTS.map((j) => `<motor name="${j.name}" joint="${j.name}" ctrlrange="${-j.maxForce} ${j.maxForce}"/>`).join('')}</actuator>
</mujoco>`.replace(/(<geom name="look_)/g, '<geom contype="0" conaffinity="0" mass="0" name="look_');
}
