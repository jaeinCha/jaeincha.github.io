// Checks the demo's A* against the shared cases in the robotics-algorithms
// submodule. Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { astar, type HeuristicName } from './astar.ts';
import { parseGridCase } from './gridcase.ts';

const dir = join(process.cwd(), 'algorithms/planning/astar/cases');
const available = existsSync(dir);
const cases = available
  ? readdirSync(dir)
      .filter((f) => f.endsWith('.txt'))
      .sort()
      .map((f) => parseGridCase(f.replace(/\.txt$/, ''), readFileSync(join(dir, f), 'utf8')))
  : [];

const ADMISSIBLE: Record<4 | 8, HeuristicName[]> = {
  4: ['manhattan', 'euclidean', 'octile', 'zero'],
  8: ['euclidean', 'octile', 'zero'],
};

test('shared cases are available', { skip: available ? false : 'algorithms/ submodule not checked out' }, () => {
  assert.ok(cases.length > 0);
});

for (const tc of cases) {
  test(`${tc.name}: optimal with every admissible heuristic`, () => {
    for (const heuristic of ADMISSIBLE[tc.connectivity]) {
      const res = astar(tc, tc.start, tc.goal, { connectivity: tc.connectivity, heuristic });
      if (tc.cost === Infinity) {
        assert.equal(res.path.length, 0, heuristic);
      } else {
        assert.ok(Math.abs(res.cost - tc.cost) < 1e-6, `${heuristic}: ${res.cost} != ${tc.cost}`);
        assert.equal(res.path[0], tc.start);
        assert.equal(res.path.at(-1), tc.goal);
      }
    }
  });

  test(`${tc.name}: heuristic never expands more than Dijkstra`, () => {
    const guided = astar(tc, tc.start, tc.goal, { connectivity: tc.connectivity });
    const dijkstra = astar(tc, tc.start, tc.goal, { connectivity: tc.connectivity, heuristic: 'zero' });
    assert.ok(guided.expanded <= dijkstra.expanded);
  });

  if (tc.cost !== Infinity) {
    test(`${tc.name}: weighted A* stays within its bound`, () => {
      for (const weight of [1.5, 3]) {
        const res = astar(tc, tc.start, tc.goal, { connectivity: tc.connectivity, weight });
        assert.ok(res.cost >= tc.cost - 1e-9 && res.cost <= weight * tc.cost + 1e-9, `w=${weight}`);
      }
    });
  }
}

test('matches the Python and C++ versions on the example (27 expansions)', { skip: !available }, () => {
  const tc = cases.find((c) => c.name === 'wall_detour_4')!;
  assert.equal(astar(tc, tc.start, tc.goal).expanded, 27);
});
