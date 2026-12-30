/** Runs the task for a while and reports how it went. Used by the tests. */
import load from '@mujoco/mujoco';
import { Warehouse, type Options } from './warehouse.ts';

export const mj = await load();

export function run(options: Partial<Options>, seconds: number, boxes = 6) {
  const w = new Warehouse(mj, options);
  let track = 0;
  let located = 0;
  let steps = 0;
  while (w.time < seconds && w.delivered < boxes) {
    w.step();
    track = Math.max(track, w.trackingError());
    located += w.localizationError();
    steps++;
  }
  const out = { delivered: w.delivered, misses: w.misses, track, located: located / steps };
  w.delete();
  return out;
}
