/**
 * Parses the shared grid test cases from the robotics-algorithms repo.
 * Format: see algorithms/common/python/gridcase.py. Kept free of imports so
 * the tests can run with plain Node.
 */

export interface GridCase {
  name: string;
  description: string;
  rows: number;
  cols: number;
  blocked: Uint8Array; // row-major, 1 = wall
  start: number; // cell index, r * cols + c
  goal: number;
  connectivity: 4 | 8;
  cost: number; // Infinity when there is no path
}

export function parseGridCase(name: string, text: string): GridCase {
  let description = '';
  let connectivity: 4 | 8 = 4;
  let cost = Infinity;
  const lines: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('%')) {
      const body = line.replace(/^%\s*/, '');
      const m = body.match(/^(connectivity|cost):\s*(.*)$/);
      if (m?.[1] === 'connectivity') connectivity = Number(m[2]) === 8 ? 8 : 4;
      else if (m?.[1] === 'cost') cost = m[2] === 'none' ? Infinity : Number(m[2]);
      else if (!description) description = body;
    } else {
      lines.push(line);
    }
  }
  const rows = lines.length;
  const cols = lines[0]?.length ?? 0;
  const blocked = new Uint8Array(rows * cols);
  let start = -1;
  let goal = -1;
  lines.forEach((row, r) => {
    if (row.length !== cols) throw new Error(`${name}: ragged rows`);
    [...row].forEach((ch, c) => {
      const i = r * cols + c;
      if (ch === '#') blocked[i] = 1;
      else if (ch === 'S') start = i;
      else if (ch === 'G') goal = i;
      else if (ch !== '.') throw new Error(`${name}: unknown cell "${ch}"`);
    });
  });
  if (start < 0 || goal < 0) throw new Error(`${name}: needs one S and one G`);
  return { name, description, rows, cols, blocked, start, goal, connectivity, cost };
}
