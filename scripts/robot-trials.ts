/**
 * Runs the warehouse robot on many random stacks, with everything on and with one
 * part off at a time, and writes src/data/robot-trials.json for the post's table.
 * Takes about 15 minutes. Run it again after changing src/manipulator/.
 *
 *   npm run robot-trials [-- <stacks per setup>]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Options } from '../src/manipulator/warehouse.ts';

const SETUPS: { key: string; options: Partial<Options> }[] = [
  { key: 'all', options: {} },
  { key: 'no-camera', options: { useCamera: false } },
  { key: 'no-dynamics', options: { modelBased: false } },
  { key: 'no-markers', options: { useMarkers: false } },
  { key: 'no-optimizer', options: { optimizePaths: false } },
  { key: 'no-weighing', options: { weighBoxes: false } },
  { key: 'worn', options: { vacuum: 0.6 } },
  { key: 'worn-no-weighing', options: { vacuum: 0.6, weighBoxes: false } },
];
const BOXES = 6;

interface Trial { seconds: number; delivered: number; misses: number; dropped: number; assisted: number; track: number; located: number }

/** One stack, until every box is delivered or taken away by a person. */
async function trial(options: Partial<Options>, seed: number): Promise<Trial> {
  const { default: load } = await import('@mujoco/mujoco');
  const { Warehouse } = await import('../src/manipulator/warehouse.ts');
  const w = new Warehouse(await load(), options, seed);
  let track = 0;
  let located = 0;
  let steps = 0;
  while (w.time < 600 && w.delivered + w.assisted < BOXES) {
    w.step();
    track += w.trackingError();
    located += w.localizationError();
    steps++;
  }
  return { seconds: w.time, delivered: w.delivered, misses: w.misses, dropped: w.dropped, assisted: w.assisted, track: (1000 * track) / steps, located: (1000 * located) / steps };
}

const [first, second] = process.argv.slice(2);
if (first === '--one') {
  const [setup, seed] = second.split(':');
  console.log(JSON.stringify(await trial(SETUPS[Number(setup)].options, Number(seed))));
} else {
  const stacks = Number(first ?? 20);
  const jobs = SETUPS.flatMap((_, s) => Array.from({ length: stacks }, (_, k) => [s, k + 1]));
  const results: Trial[][] = SETUPS.map(() => []);
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [s, seed] = job;
      const out = await new Promise<string>((done, fail) => {
        const child = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', fileURLToPath(import.meta.url), '--one', `${s}:${seed}`], { stdio: ['ignore', 'pipe', 'inherit'] });
        let text = '';
        child.stdout.on('data', (d) => (text += d));
        child.on('close', (code) => (code ? fail(new Error(`${SETUPS[s].key}, stack ${seed} failed`)) : done(text)));
      });
      results[s].push(JSON.parse(out));
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 4) }, worker));
  const sum = (list: Trial[], k: keyof Trial) => list.reduce((t, r) => t + r[k], 0);
  const setups = Object.fromEntries(SETUPS.map(({ key }, s) => {
    const r = results[s];
    const delivered = sum(r, 'delivered');
    return [key, {
      delivered, misses: sum(r, 'misses'), dropped: sum(r, 'dropped'), assisted: sum(r, 'assisted'),
      perHour: Math.round((3600 * delivered) / sum(r, 'seconds')),
      track: Math.round(sum(r, 'track') / r.length), located: Math.round(sum(r, 'located') / r.length),
    }];
  }));
  writeFileSync(new URL('../src/data/robot-trials.json', import.meta.url), `${JSON.stringify({ stacks, boxes: stacks * BOXES, setups }, null, 2)}\n`);
  console.table(setups);
}
