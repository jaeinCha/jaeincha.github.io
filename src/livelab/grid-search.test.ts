// Checks the demos' BFS, DFS, and Dijkstra against the shared cases in the
// robotics-algorithms submodule. Run with: npm run test:livelab
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { search } from './grid-search.ts';
import { parseGridCase } from './gridcase.ts';

const load = (name: string) => {
  const dir = join(process.cwd(), 'algorithms/planning', name, 'cases');
  return existsSync(dir) ? readdirSync(dir).map((f) => parseGridCase(f, readFileSync(join(dir, f), 'utf8'))) : [];
};
const basic = load('bfs-dfs');
const terrain = load('dijkstra');

test('grid search: shared cases', { skip: basic.length ? false : 'algorithms/ submodule not checked out' }, () => {
  for (const tc of basic) {
    const b = search('bfs', tc, tc.start, tc.goal);
    const d = search('dfs', tc, tc.start, tc.goal);
    assert.equal(b.cost, tc.cost, tc.name);
    assert.equal(b.expanded, tc.counts.bfs_expanded, tc.name);
    assert.ok(d.cost >= tc.cost && Number.isFinite(d.cost) === Number.isFinite(tc.cost), tc.name);
    assert.equal(d.expanded, tc.counts.dfs_expanded, tc.name);
  }
  assert.ok(terrain.length > 0);
  for (const tc of terrain) {
    const r = search('dijkstra', tc, tc.start, tc.goal);
    assert.equal(r.cost, tc.cost, tc.name);
    assert.equal(r.expanded, tc.counts.expanded, tc.name);
  }
});
