/**
 * BFS, DFS, and Dijkstra on a 4-connected grid, for the LiveLab demos.
 *
 * TypeScript ports of algorithms/planning/bfs-dfs and algorithms/planning/dijkstra
 * (Python and C++), with the same neighbor order and tie-breaking, tested against
 * the same cases. Each search is a generator so the demo can animate it.
 */
import { OpenSet, neighbors, type Grid, type SearchEvent } from './astar.ts';

export type Algorithm = 'bfs' | 'dfs' | 'dijkstra';
type Steps = Generator<SearchEvent>;

const around = (grid: Grid, cell: number) => neighbors(grid, cell, 4).map(([next]) => next);
const enter = (grid: Grid, cell: number) => grid.terrain?.[cell] ?? 1;

function done(grid: Grid, parent: Int32Array, goal: number, expanded: number): SearchEvent {
  const path: number[] = [];
  for (let k = goal; k >= 0; k = parent[k]) path.push(k);
  path.reverse();
  return { type: 'done', path, cost: path.slice(1).reduce((s, c) => s + enter(grid, c), 0), expanded };
}
const failed = (expanded: number): SearchEvent => ({ type: 'done', path: [], cost: Infinity, expanded });

const UNSEEN = -2;

function* bfs(grid: Grid, start: number, goal: number): Steps {
  const queue = [start];
  const parent = new Int32Array(grid.rows * grid.cols).fill(UNSEEN);
  parent[start] = -1;
  yield { type: 'open', cell: start, g: 0, f: 0 };
  let expanded = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell === goal) return yield done(grid, parent, goal, expanded);
    expanded++;
    yield { type: 'close', cell };
    for (const next of around(grid, cell)) {
      if (parent[next] !== UNSEEN) continue;
      parent[next] = cell;
      queue.push(next);
      yield { type: 'open', cell: next, g: 0, f: 0 };
    }
  }
  yield failed(expanded);
}

function* dfs(grid: Grid, start: number, goal: number): Steps {
  const stack: [cell: number, from: number][] = [[start, -1]];
  const parent = new Int32Array(grid.rows * grid.cols).fill(UNSEEN);
  yield { type: 'open', cell: start, g: 0, f: 0 };
  let expanded = 0;
  while (stack.length) {
    const [cell, from] = stack.pop()!;
    if (parent[cell] !== UNSEEN) continue;
    parent[cell] = from;
    if (cell === goal) return yield done(grid, parent, goal, expanded);
    expanded++;
    yield { type: 'close', cell };
    for (const next of around(grid, cell).reverse()) {
      if (parent[next] !== UNSEEN) continue;
      stack.push([next, cell]);
      yield { type: 'open', cell: next, g: 0, f: 0 };
    }
  }
  yield failed(expanded);
}

function* dijkstra(grid: Grid, start: number, goal: number): Steps {
  const n = grid.rows * grid.cols;
  const cost = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const open = new OpenSet();
  cost[start] = 0;
  open.push(0, start);
  yield { type: 'open', cell: start, g: 0, f: 0 };
  let expanded = 0;
  while (open.size) {
    const cell = open.pop();
    if (closed[cell]) continue;
    if (cell === goal) return yield done(grid, parent, goal, expanded);
    closed[cell] = 1;
    expanded++;
    yield { type: 'close', cell };
    for (const next of around(grid, cell)) {
      const g = cost[cell] + enter(grid, next);
      if (g >= cost[next]) continue;
      cost[next] = g;
      parent[next] = cell;
      open.push(g, next);
      yield { type: 'open', cell: next, g, f: g };
    }
  }
  yield failed(expanded);
}

export const SEARCHES: Record<Algorithm, (grid: Grid, start: number, goal: number) => Steps> = { bfs, dfs, dijkstra };

export function search(algorithm: Algorithm, grid: Grid, start: number, goal: number) {
  for (const e of SEARCHES[algorithm](grid, start, goal)) if (e.type === 'done') return e;
  throw new Error('search ended without a result');
}
