/**
 * Suction. Vacuum presses the box against the pad, and the box comes off when its
 * weight and motion ask for more than the vacuum can give.
 */
import { boxDistance, type Obstacle } from './planning.ts';
import type { Vec3 } from './robot.ts';

const VACUUM = 700; // N with a perfect seal
const GRIP = 0.6; // friction between the pad and cardboard
const LEVER = 0.12; // m, how far the pad's edge is from its middle
const PAD = { y: 0.14, z: 0.09 };

// [region suction]
/**
 * Share of the vacuum in use, where 1 means the box comes off. `force` is what the
 * pad has to supply, in the gripper's frame (x points into the box). The box hangs
 * out in front, so its weight also tries to peel it off the pad.
 */
export function suctionLoad(force: Vec3, depth: number, seal: number): number {
  const sideways = Math.hypot(force[1], force[2]);
  const pull = Math.max(0, -force[0]);
  const peel = (sideways * depth) / LEVER;
  return (sideways / GRIP + pull + peel) / (VACUUM * seal);
}

/** How fast the robot may accelerate a box without using more than `limit` of the vacuum. */
export function safeAcceleration(mass: number, depth: number, seal: number, limit = 0.85): number {
  const still = suctionLoad([0, 0, 9.81 * mass], depth, seal);
  return 9.81 * (limit / still - 1);
}
// [endregion]

/** Fraction of the pad that is on the box's face. */
export function coverage(toWorld: (p: Vec3) => Vec3, box: Obstacle): number {
  let on = 0;
  for (let i = 0; i < 7; i++) {
    for (let k = 0; k < 5; k++) {
      const p = toWorld([0.004, PAD.y * (i / 3 - 1), PAD.z * (k / 2 - 1)]);
      if (boxDistance(box, p).d < 0.006) on++;
    }
  }
  return on / 35;
}
