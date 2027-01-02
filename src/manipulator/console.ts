/**
 * The plots under the 3D view: a minute of history on one shared time axis, and
 * how hard each joint is working. Drawn in the site's ink and demo blue, with
 * dots instead of tints.
 */
import { BASE, DOF, JOINTS } from './robot.ts';
import type { Phase, Warehouse } from './warehouse.ts';

export const WINDOW = 60; // s shown
const EVERY = 0.1; // s between samples

export interface Point { time: number; phase: Phase; track: number; located: number; bound: number; suction: number; load: number }

/** Keeps the last minute of readings. */
export class History {
  points: Point[] = [];
  peaks: number[] = new Array(DOF).fill(0);
  private worst = 0;

  /** Call after every simulation step. */
  add(sim: Warehouse) {
    this.worst = Math.max(this.worst, sim.trackingError());
    const last = this.points.at(-1);
    if (last && sim.time - last.time < EVERY - 1e-9) return;
    sim.jointLoad().forEach((v, i) => (this.peaks[i] = Math.max(v, this.peaks[i] * 0.985)));
    this.points.push({
      time: sim.time, phase: sim.phase, track: 1000 * this.worst,
      located: 1000 * sim.localizationError(), bound: 1000 * sim.positionBound(),
      suction: 100 * sim.suction, load: sim.load,
    });
    this.worst = 0;
    while (this.points[0].time < sim.time - WINDOW) this.points.shift();
  }

  /** The reading closest to a time. */
  at(time: number): Point | undefined {
    return this.points.reduce<Point | undefined>((best, p) => (!best || Math.abs(p.time - time) < Math.abs(best.time - time) ? p : best), undefined);
  }

  /** Stretches of time spent in each phase. */
  phases(): { phase: Phase; from: number; to: number }[] {
    const out: { phase: Phase; from: number; to: number }[] = [];
    for (const p of this.points) {
      const last = out.at(-1);
      if (last?.phase === p.phase) last.to = p.time;
      else {
        if (last) last.to = p.time;
        out.push({ phase: p.phase, from: p.time, to: p.time });
      }
    }
    return out;
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** A repeating dot pattern that covers `level` of the area. */
function dots(c: CanvasRenderingContext2D, color: string, level: number): CanvasPattern {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 8;
  const t = tile.getContext('2d')!;
  t.fillStyle = color;
  BAYER.forEach((v, i) => { if (v < 16 * level) t.fillRect(2 * (i % 4), 2 * (i >> 2), 2, 2); });
  return c.createPattern(tile, 'repeat')!;
}

export interface Inks { ink: string; accent: string; muted: string; grid: string; paper: string; font: string }

/** How dense the dots are for each phase, so neighbors look different. */
const DENSITY: Record<Phase, number> = { Look: 1, Drive: 0.13, Reach: 0.38, Grab: 0.75, Carry: 0.25, Place: 0.56, Stopped: 0 };

interface Row { label: string; unit: string; value: (p: Point) => number; max: number; band?: (p: Point) => number; limit?: number }
const ROWS: Row[] = [
  { label: 'Gripper off its path', unit: 'mm', value: (p) => p.track, max: 40 },
  { label: 'Position estimate off by', unit: 'mm', value: (p) => p.located, max: 30, band: (p) => p.bound },
  { label: 'Suction in use', unit: '%', value: (p) => p.suction, max: 110, limit: 100 },
];
const TASK = 24;
const LABEL = 24;
const PLOT = 46;
export const stripHeight = LABEL + TASK + ROWS.length * (LABEL + PLOT) + 30;

/** Draws the task bar and the plots. `pointer` is a position from 0 to 1 across, or null. */
export function drawStrip(c: CanvasRenderingContext2D, width: number, history: History, inks: Inks, pointer: number | null) {
  c.clearRect(0, 0, width, stripHeight);
  const now = history.points.at(-1)?.time ?? 0;
  const x = (time: number) => ((time - now + WINDOW) / WINDOW) * width;
  const picked = pointer === null ? undefined : history.at(now - WINDOW + pointer * WINDOW);
  const shown = picked ?? history.points.at(-1);
  const text = (s: string, px: number, py: number, color: string, align: CanvasTextAlign = 'left', size = 15) => {
    c.font = `${size}px ${inks.font}`;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(s, px, py);
  };
  c.textBaseline = 'alphabetic';
  c.lineWidth = 1;

  text('Task', 0, 16, inks.muted);
  text(shown?.phase ?? 'Not started', width, 16, inks.ink, 'right');
  let y = LABEL;
  for (const { phase, from, to } of history.phases()) {
    const left = Math.round(Math.max(0, x(from)));
    const right = Math.round(x(to));
    if (right - left < 2) continue;
    c.fillStyle = dots(c, phase === 'Stopped' ? inks.ink : inks.accent, DENSITY[phase]);
    c.fillRect(left, y, right - left - 2, TASK);
    c.strokeStyle = inks.accent;
    c.strokeRect(left + 0.5, y + 0.5, right - left - 3, TASK - 1);
    c.font = `15px ${inks.font}`;
    const wide = c.measureText(phase).width;
    if (right - left > wide + 16) {
      c.fillStyle = inks.paper;
      c.fillRect(left + 4, y + 3, wide + 8, TASK - 6);
      text(phase, left + 8, y + 17, inks.ink);
    }
  }
  y += TASK;

  for (const row of ROWS) {
    const top = y + LABEL;
    const base = top + PLOT;
    const at = (v: number) => base - (Math.min(v, row.max) / row.max) * PLOT;
    text(row.label, 0, y + 18, inks.muted);
    if (shown) text(`${row.value(shown).toFixed(0)} ${row.unit}`, width, y + 18, inks.ink, 'right');
    c.strokeStyle = inks.grid;
    c.beginPath();
    c.moveTo(0, base + 0.5);
    c.lineTo(width, base + 0.5);
    c.stroke();
    if (row.band && history.points.length) {
      c.fillStyle = dots(c, inks.accent, 0.25);
      c.beginPath();
      c.moveTo(x(history.points[0].time), base);
      for (const p of history.points) c.lineTo(x(p.time), at(row.band(p)));
      c.lineTo(x(history.points.at(-1)!.time), base);
      c.fill();
    }
    if (row.limit) {
      const line = Math.round(at(row.limit)) + 0.5;
      c.strokeStyle = inks.muted;
      c.setLineDash([2, 4]);
      c.beginPath();
      c.moveTo(0, line);
      c.lineTo(width, line);
      c.stroke();
      c.setLineDash([]);
    }
    c.strokeStyle = inks.ink;
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.beginPath();
    history.points.forEach((p, i) => (i ? c.lineTo(x(p.time), at(row.value(p))) : c.moveTo(x(p.time), at(row.value(p)))));
    c.stroke();
    c.lineWidth = 1;
    y = base;
  }

  // One time axis for everything above it.
  for (const ago of width < 420 ? [60, 30, 0] : [60, 45, 30, 15, 0]) {
    const px = width * (1 - ago / WINDOW);
    text(ago ? `${ago} s ago` : 'Now', px, y + 22, inks.muted, ago === 60 ? 'left' : ago ? 'center' : 'right', 14);
  }
  if (picked) {
    const px = Math.round(x(picked.time)) + 0.5;
    c.strokeStyle = inks.accent;
    c.beginPath();
    c.moveTo(px, LABEL);
    c.lineTo(px, y);
    c.stroke();
  }
}

export const JOINT_NAMES = ['Base forward', 'Base sideways', 'Base turn', 'Turret', 'Shoulder', 'Elbow', 'Wrist pitch', 'Wrist yaw', 'Wrist roll'];
const BAR = 24;
export const jointsHeight = JOINTS.length * BAR;

/** One bar per joint: torque in use now, and a mark at the recent peak. */
export function drawJoints(c: CanvasRenderingContext2D, width: number, loads: number[], peaks: number[], inks: Inks) {
  c.clearRect(0, 0, width, jointsHeight);
  c.font = `15px ${inks.font}`;
  c.textBaseline = 'alphabetic';
  const from = 112;
  const long = width - from - 46;
  loads.forEach((v, i) => {
    const y = i * BAR;
    c.textAlign = 'left';
    c.fillStyle = inks.muted;
    c.fillText(JOINT_NAMES[i], 0, y + 17);
    c.textAlign = 'right';
    c.fillStyle = inks.ink;
    c.fillText(`${Math.round(100 * v)}%`, width, y + 17);
    c.strokeStyle = inks.grid;
    c.strokeRect(from + 0.5, y + 6.5, long - 1, 11);
    c.fillStyle = v > 0.9 ? inks.ink : dots(c, inks.accent, i < BASE ? 0.5 : 0.75);
    c.fillRect(from + 1, y + 7, Math.max(0, Math.min(1, v) * (long - 2)), 10);
    c.fillStyle = inks.ink;
    c.fillRect(from + Math.round(Math.min(1, peaks[i]) * (long - 2)), y + 4, 2, 16);
  });
}
