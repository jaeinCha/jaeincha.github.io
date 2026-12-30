/**
 * The robot: an omnidirectional base with a six-joint arm and a vacuum gripper,
 * in the style of warehouse box-moving robots. This file is the single source of
 * its geometry: the MuJoCo model, the kinematics, and the planner all read it.
 */
export type Vec3 = [number, number, number];
export type Mat3 = number[]; // 9 numbers, row-major

export interface Joint {
  name: string;
  type: 'slide' | 'hinge';
  axis: 0 | 1 | 2; // x, y, or z in the joint's own frame
  offset: Vec3; // from the previous joint's frame
  min: number;
  max: number;
  maxVel: number;
  maxAcc: number;
  maxForce: number; // N or Nm
}

const j = (name: string, type: Joint['type'], axis: Joint['axis'], offset: Vec3, range: number, maxVel: number, maxAcc: number, maxForce: number): Joint =>
  ({ name, type, axis, offset, min: -range, max: range, maxVel, maxAcc, maxForce });

export const JOINTS: Joint[] = [
  j('base_x', 'slide', 0, [0, 0, 0], 100, 1.2, 1.0, 2500),
  j('base_y', 'slide', 1, [0, 0, 0], 100, 1.2, 1.0, 2500),
  j('base_yaw', 'hinge', 2, [0, 0, 0], 100, 1.2, 1.5, 1500),
  j('turret', 'hinge', 2, [0, 0, 0.36], 3, 1.8, 4, 500),
  j('shoulder', 'hinge', 1, [0.05, 0, 0.34], 2.6, 1.5, 4, 700),
  j('elbow', 'hinge', 1, [0.75, 0, 0], 2.7, 1.8, 5, 450),
  j('wrist_pitch', 'hinge', 1, [0.7, 0, 0], 2.6, 2.5, 8, 200),
  j('wrist_yaw', 'hinge', 2, [0.12, 0, 0], 1.8, 2.5, 8, 100),
  j('wrist_roll', 'hinge', 0, [0.08, 0, 0], 3, 2.5, 8, 60),
];
export const DOF = JOINTS.length;
export const BASE = 3; // the first three joints are the base
export const ARM = DOF - BASE;
export const TOOL: Vec3 = [0.16, 0, 0]; // suction pad, from the last joint
export const BASE_HALF: Vec3 = [0.45, 0.35, 0.13];
export const BASE_Z = 0.2; // center height of the base body

/** Arm folded over the base for driving, gripper level. */
export const TUCK = [0, -2.2, 2.6, -0.4, 0, 0];

/** Spheres that cover the arm, for collision checks: [joint index, position, radius]. */
export const ARM_SPHERES: [number, Vec3, number][] = [
  [4, [0.2, 0, 0], 0.1], [4, [0.4, 0, 0], 0.1], [4, [0.6, 0, 0], 0.1], [4, [0.75, 0, 0], 0.11],
  [5, [0.2, 0, 0], 0.085], [5, [0.4, 0, 0], 0.085], [5, [0.58, 0, 0], 0.085], [5, [0.7, 0, 0], 0.09],
  [7, [0.04, 0, 0], 0.08], [8, [0.07, 0, 0], 0.08],
];
