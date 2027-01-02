/** Runs the task for a while and reports how it went. Used by the tests. */
import load from '@mujoco/mujoco';
import { Warehouse, type Options } from './warehouse.ts';

export const mj = await load();

export function run(options: Partial<Options>, seconds: number, prepare?: (w: Warehouse) => void) {
  const w = new Warehouse(mj, options);
  prepare?.(w);
  let track = 0;
  let located = 0;
  let steps = 0;
  while (w.time < seconds && w.delivered + w.assisted < w.boxes.length) {
    w.step();
    track = Math.max(track, w.trackingError());
    located += w.localizationError();
    steps++;
  }
  const { delivered, misses, dropped, assisted, log } = w;
  w.delete();
  return { delivered, misses, dropped, assisted, log, track, located: located / steps };
}
