/**
 * The term paper's model: a two-node thermal network of a ground robot (shell
 * and electronics) heated by a fire flux that fluctuates as an
 * Ornstein-Uhlenbeck (OU) process.
 *
 *   C_s dT_s = [A_s (q + eta) - (T_s - T_e)/R - h A_s (T_s - T_g)] dt
 *   C_e dT_e = [(T_s - T_e)/R + P_int] dt
 *   d eta    = -(eta / tau) dt + sigma sqrt(2 / tau) dW
 *
 * Parameters are the paper's base case. The paper steps everything with
 * Euler-Maruyama at 0.1 s; here eta uses its exact OU update, which allows a
 * 0.5 s step in the browser. fire.test.ts compares the results with the
 * numbers in the paper's Table I.
 */
import { makeRng } from './random.ts';

export const FIRE = {
  qBar: 2400, // W/m^2, mean incident flux
  gas: 150, // deg C
  limit: 52, // deg C, electronics limit
  start: 25, // deg C
  area: 0.4, // m^2
  shellC: 6222, // J/K
  coreC: 5000, // J/K
  R: 0.5, // K/W
  h: 15, // W/(m^2 K)
  power: 50, // W
  mission: 1800, // s
};
export const DT = 0.5;
const STEPS = FIRE.mission / DT;

/** One step of the thermal network under incident flux q (W/m^2). */
function heat(ts: number, te: number, q: number): [number, number] {
  const { area, shellC, coreC, R, h, gas, power } = FIRE;
  const through = (ts - te) / R;
  return [
    ts + (DT * (area * q - through - h * area * (ts - gas))) / shellC,
    te + (DT * (through + power)) / coreC,
  ];
}

/** Electronics temperature under a steady flux, and when it reaches the limit (s). */
export function steady() {
  const temps = new Float64Array(STEPS + 1);
  let ts = FIRE.start;
  let te = FIRE.start;
  let failure = Infinity;
  temps[0] = te;
  for (let k = 1; k <= STEPS; k++) {
    const before = te;
    [ts, te] = heat(ts, te, FIRE.qBar);
    temps[k] = te;
    if (failure === Infinity && te >= FIRE.limit) failure = (k - 1 + (FIRE.limit - before) / (te - before)) * DT;
  }
  return { temps, failure };
}

export interface FireRun {
  /** First time each path reaches the limit, in seconds; Infinity if it never does. */
  failures: Float64Array;
  /** Electronics temperature of the first `keep` paths, every `every` steps. */
  paths: Float64Array[];
  /** Incident flux of the first path (W/m^2), every `every` steps. */
  flux: Float64Array;
  /** Seconds between stored samples. */
  sampleDt: number;
}

export function simulateFire(sigma: number, tau: number, paths: number, seed: number, keep = 24, every = 10): FireRun {
  const rng = makeRng(seed);
  const decay = Math.exp(-DT / tau);
  const kick = sigma * Math.sqrt(1 - decay * decay);
  const samples = Math.floor(STEPS / every) + 1;
  const failures = new Float64Array(paths).fill(Infinity);
  const kept: Float64Array[] = [];
  const flux = new Float64Array(samples);

  for (let p = 0; p < paths; p++) {
    const store = p < keep ? new Float64Array(samples) : null;
    if (store) {
      store[0] = FIRE.start;
      kept.push(store);
    }
    let ts = FIRE.start;
    let te = FIRE.start;
    let eta = sigma * rng.normal();
    if (p === 0) flux[0] = FIRE.qBar + eta;
    for (let k = 1; k <= STEPS; k++) {
      [ts, te] = heat(ts, te, FIRE.qBar + eta);
      eta = decay * eta + kick * rng.normal();
      if (failures[p] === Infinity && te >= FIRE.limit) {
        failures[p] = k * DT;
        if (!store) break; // nothing left to record for this path
      }
      if (store && k % every === 0) {
        store[k / every] = te;
        if (p === 0) flux[k / every] = FIRE.qBar + eta;
      }
    }
  }
  return { failures, paths: kept, flux, sampleDt: every * DT };
}

/** Failure-time statistics, in seconds. Mean and spread are over paths that failed. */
export function failureStats(failures: Float64Array) {
  const sorted = Float64Array.from(failures).sort();
  const failed = sorted.filter(Number.isFinite);
  const mean = failed.reduce((a, b) => a + b, 0) / failed.length;
  const std = Math.sqrt(failed.reduce((a, b) => a + (b - mean) ** 2, 0) / failed.length);
  return { mean, std, p05: sorted[Math.floor(0.05 * sorted.length)] };
}
