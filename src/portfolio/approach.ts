/**
 * A simplified "come here" for a social robot, seen from above. Written for the
 * website to show the idea; it is not the robot's code, and the distances and
 * speeds are picked for the demo.
 *
 * The robot walks to a point one standoff short of the person, facing them. It
 * re-aims while they move. If they leave its view, it finishes the walk to where
 * it last saw them, then turns on the spot to look for them.
 */
export interface Pose {
  x: number;
  y: number;
  theta: number;
}
export interface Point {
  x: number;
  y: number;
}
export type Mode = 'waiting' | 'walking' | 'arrived' | 'searching' | 'lost';

export const STANDOFF = 1; // m
export const VIEW = (100 * Math.PI) / 180; // full viewing angle
const SPEED = 0.8; // m/s
const TURN = 1.6; // rad/s
const TOLERANCE = 0.05; // m

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const bearing = (from: Point, to: Point) => Math.atan2(to.y - from.y, to.x - from.x);

export const sees = (robot: Pose, person: Point) => Math.abs(wrap(bearing(robot, person) - robot.theta)) <= VIEW / 2;

/** Where to stand: on the line to the person, one standoff short, facing them. */
export function goalFor(robot: Point, person: Point): Pose {
  const theta = bearing(robot, person);
  const go = Math.max(0, distance(robot, person) - STANDOFF);
  return { x: robot.x + Math.cos(theta) * go, y: robot.y + Math.sin(theta) * go, theta };
}

export class Approach {
  robot: Pose;
  mode: Mode = 'waiting';
  lastSeen: Point | null = null;
  private turned = 0;

  constructor(robot: Pose) {
    this.robot = { ...robot };
  }

  call() {
    this.lastSeen = null;
    this.turned = 0;
    this.mode = 'searching';
  }

  get goal(): Pose | null {
    return this.lastSeen && this.mode === 'walking' ? goalFor(this.robot, this.lastSeen) : null;
  }

  update(person: Point, dt: number) {
    if (this.mode === 'waiting' || this.mode === 'lost') return;
    const { robot } = this;
    const visible = sees(robot, person);
    if (visible) {
      this.lastSeen = { ...person };
      this.turned = 0;
    }

    if (this.mode === 'arrived') {
      // Keep facing the person; follow up only if they walk well away.
      if (!visible) this.mode = 'searching';
      else if (distance(robot, person) > STANDOFF + 0.6) this.mode = 'walking';
      else this.turnToward(bearing(robot, person), dt);
      return;
    }
    if (this.mode === 'searching') {
      if (visible) {
        this.mode = 'walking';
        return;
      }
      robot.theta = wrap(robot.theta + TURN * dt);
      this.turned += TURN * dt;
      if (this.turned >= 2 * Math.PI) this.mode = 'lost';
      return;
    }

    const goal = goalFor(robot, this.lastSeen!);
    const left = distance(robot, goal);
    const aligned = this.turnToward(goal.theta, dt);
    if (left <= TOLERANCE) {
      if (!visible) this.mode = 'searching';
      else if (aligned) this.mode = 'arrived';
      return;
    }
    if (aligned) {
      const go = Math.min(left, SPEED * dt);
      robot.x += Math.cos(robot.theta) * go;
      robot.y += Math.sin(robot.theta) * go;
    }
  }

  /** Turns toward a heading. True once roughly facing it. */
  private turnToward(theta: number, dt: number) {
    const error = wrap(theta - this.robot.theta);
    const turn = Math.sign(error) * Math.min(Math.abs(error), TURN * dt);
    this.robot.theta = wrap(this.robot.theta + turn);
    return Math.abs(error - turn) < 0.2;
  }
}
