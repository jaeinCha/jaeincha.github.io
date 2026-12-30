/** Loads src/data/skills.yaml for the home page's skill map and checks it. */
import { parse } from 'yaml';
import raw from '../data/skills.yaml?raw';

export interface Work {
  title: string;
  short?: string;
  when?: string;
  post?: string;
  href?: string;
  skills: string[];
}

const data = parse(raw) as { skills: Record<string, string[]>; work: Work[] };

export const SKILL_GROUPS = Object.entries(data.skills).map(([label, skills]) => ({ label, skills }));
export const WORK = data.work;

const known = SKILL_GROUPS.flatMap((g) => g.skills);
const repeated = known.find((s, i) => known.indexOf(s) !== i);
if (repeated) throw new Error(`src/data/skills.yaml: "${repeated}" is listed twice.`);
for (const w of WORK) {
  if (!w.title || !w.skills?.length) throw new Error('src/data/skills.yaml: every work entry needs a title and skills.');
  const unknown = w.skills.find((s) => !known.includes(s));
  if (unknown) throw new Error(`src/data/skills.yaml: "${w.title}" uses "${unknown}", which isn't in any skill group.`);
}
