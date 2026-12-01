/**
 * The cart-pole running in MuJoCo (WebAssembly), stepped the same way the
 * Python environment steps it: one control step = FRAME_SKIP physics steps
 * with the force held constant. See robot_learning/envs/cartpole_swingup.py.
 *
 * Takes the loaded MuJoCo module as a parameter, so it works both in the
 * browser and in the Node tests.
 */

export const FRAME_SKIP = 2;
export const RAIL_LIMIT = 2.4;

// Minimal shape of the parts of @mujoco/mujoco used here.
interface MjModel {
  delete(): void;
  body(name: string): { id: number };
}
interface MjData {
  qpos: Float64Array;
  qvel: Float64Array;
  ctrl: Float64Array;
  xfrc_applied: Float64Array;
  time: number;
  delete(): void;
}
export interface MujocoModule {
  MjModel: { from_xml_string(xml: string): MjModel };
  MjData: new (model: MjModel) => MjData;
  mj_step(m: MjModel, d: MjData): void;
  mj_forward(m: MjModel, d: MjData): void;
  mj_resetData(m: MjModel, d: MjData): void;
}

export type State = [x: number, theta: number, xDot: number, thetaDot: number];

export class CartPoleSim {
  private mj: MujocoModule;
  private model: MjModel;
  private data: MjData;
  private poleId: number;

  constructor(mj: MujocoModule, xml: string) {
    this.mj = mj;
    this.model = mj.MjModel.from_xml_string(xml);
    this.data = new mj.MjData(this.model);
    this.poleId = this.model.body('pole').id;
  }

  reset(state: State): void {
    const [x, t, xd, td] = state;
    this.mj.mj_resetData(this.model, this.data);
    this.data.qpos[0] = x;
    this.data.qpos[1] = t;
    this.data.qvel[0] = xd;
    this.data.qvel[1] = td;
    this.mj.mj_forward(this.model, this.data);
  }

  /**
   * One control step. `force` is the cart force in newtons (clamped by the
   * model to its actuator range). `push` is an extra horizontal force on the
   * pole, for the demo's nudges.
   */
  controlStep(force: number, push = 0): void {
    this.data.ctrl[0] = force;
    this.data.xfrc_applied[6 * this.poleId] = push;
    for (let k = 0; k < FRAME_SKIP; k++) this.mj.mj_step(this.model, this.data);
    this.data.xfrc_applied[6 * this.poleId] = 0;
  }

  state(): State {
    return [this.data.qpos[0], this.data.qpos[1], this.data.qvel[0], this.data.qvel[1]];
  }

  /** Same observation as the Python environment: x, cos, sin, x_dot, theta_dot. */
  observe(): number[] {
    const [x, t, xd, td] = this.state();
    return [x, Math.cos(t), Math.sin(t), xd, td];
  }

  get time(): number {
    return this.data.time;
  }

  dispose(): void {
    this.data.delete();
    this.model.delete();
  }
}
