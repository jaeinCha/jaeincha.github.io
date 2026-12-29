/**
 * A* search on a grid, for the LiveLab demo.
 *
 * A TypeScript port of algorithms/planning/astar (Python and C++). It follows
 * the same rules and tie-breaking, and is tested against the same cases
 * (npm run test:livelab). The search is a generator so the demo can animate
 * it one event at a time; `astar()` runs it to the end.
 */

export type HeuristicName = 'manhattan' | 'euclidean' | 'octile' | 'zero';

export interface Grid {
  rows: number;
  cols: number;
  blocked: Uint8Array; // row-major, 1 = wall
  terrain?: Uint8Array; // cost to enter each cell; only Dijkstra uses it
}

export interface Options {
  connectivity?: 4 | 8;
  heuristic?: HeuristicName;
  weight?: number;
}

export type SearchEvent =
  | { type: 'open'; cell: number; g: number; f: number } // added to or improved in the open set
  | { type: 'close'; cell: number } // taken off the open set and expanded
  | { type: 'done'; path: number[]; cost: number; expanded: number };

const SQRT2 = Math.SQRT2;

export function heuristic(name: HeuristicName, cols: number, a: number, b: number): number {
  const dr = Math.abs(Math.floor(a / cols) - Math.floor(b / cols));
  const dc = Math.abs((a % cols) - (b % cols));
  switch (name) {
    case 'manhattan':
      return dr + dc;
    case 'euclidean':
      return Math.hypot(dr, dc);
    case 'octile':
      return dr + dc + (SQRT2 - 2) * Math.min(dr, dc);
    case 'zero':
      return 0;
  }
}

/** Legal moves from a cell as [neighbor, step cost] pairs. */
export function neighbors(grid: Grid, cell: number, connectivity: 4 | 8): [number, number][] {
  const { rows, cols, blocked } = grid;
  const r = Math.floor(cell / cols);
  const c = cell % cols;
  const free = (rr: number, cc: number) => rr >= 0 && rr < rows && cc >= 0 && cc < cols && !blocked[rr * cols + cc];
  const out: [number, number][] = [];
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    if (free(r + dr, c + dc)) out.push([(r + dr) * cols + c + dc, 1]);
  }
  if (connectivity === 8) {
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      // No cutting between two walls: both orthogonal neighbors must be free.
      if (free(r + dr, c + dc) && free(r + dr, c) && free(r, c + dc)) out.push([(r + dr) * cols + c + dc, SQRT2]);
    }
  }
  return out;
}

/** Min-heap ordered by f, then by insertion order (matching heapq and std::priority_queue in the repo). */
export class OpenSet {
  private items: { f: number; order: number; cell: number }[] = [];
  private counter = 0;

  get size() {
    return this.items.length;
  }

  push(f: number, cell: number) {
    const items = this.items;
    items.push({ f, order: this.counter++, cell });
    let i = items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      [items[i], items[p]] = [items[p], items[i]];
      i = p;
    }
  }

  pop(): number {
    const items = this.items;
    const top = items[0].cell;
    const last = items.pop()!;
    if (items.length) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < items.length && this.less(l, m)) m = l;
        if (r < items.length && this.less(r, m)) m = r;
        if (m === i) break;
        [items[i], items[m]] = [items[m], items[i]];
        i = m;
      }
    }
    return top;
  }

  private less(a: number, b: number) {
    const x = this.items[a];
    const y = this.items[b];
    return x.f !== y.f ? x.f < y.f : x.order < y.order;
  }
}

export function* astarSteps(grid: Grid, start: number, goal: number, options: Options = {}): Generator<SearchEvent> {
  const connectivity = options.connectivity ?? 4;
  const hName = options.heuristic ?? (connectivity === 4 ? 'manhattan' : 'octile');
  const weight = options.weight ?? 1;
  const h = (cell: number) => heuristic(hName, grid.cols, cell, goal);

  const n = grid.rows * grid.cols;
  const g = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const open = new OpenSet();
  let expanded = 0;

  g[start] = 0;
  open.push(weight * h(start), start);
  yield { type: 'open', cell: start, g: 0, f: weight * h(start) };

  while (open.size) {
    const cell = open.pop();
    if (closed[cell]) continue; // a stale entry; already expanded
    if (cell === goal) {
      const path: number[] = [];
      for (let k = goal; k !== -1; k = parent[k]) path.push(k);
      yield { type: 'done', path: path.reverse(), cost: g[goal], expanded };
      return;
    }
    closed[cell] = 1;
    expanded++;
    yield { type: 'close', cell };

    for (const [next, step] of neighbors(grid, cell, connectivity)) {
      if (closed[next]) continue;
      const newG = g[cell] + step;
      if (newG < g[next]) {
        g[next] = newG;
        parent[next] = cell;
        const f = newG + weight * h(next);
        open.push(f, next);
        yield { type: 'open', cell: next, g: newG, f };
      }
    }
  }
  yield { type: 'done', path: [], cost: Infinity, expanded };
}

export function astar(grid: Grid, start: number, goal: number, options: Options = {}) {
  for (const event of astarSteps(grid, start, goal, options)) {
    if (event.type === 'done') return event;
  }
  throw new Error('search ended without a result');
}
