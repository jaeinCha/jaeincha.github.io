/** Loads and checks src/data/livelab.yaml. */
import { parse } from 'yaml';
import raw from '../data/livelab.yaml?raw';
import { SERIES } from './taxonomy';

export interface LiveLabArea {
  key: string;
  title: string;
  description: string;
  series?: string;
}

export interface LiveLabDemo {
  key: string;
  title: string;
  area: string;
  status: 'live' | 'planned';
  summary: string;
  /** A key in public/images/dither/, for live demos. */
  picture?: string;
}

const fail = (msg: string): never => {
  throw new Error(`src/data/livelab.yaml: ${msg}`);
};

const data = parse(raw) as {
  areas?: Record<string, Omit<LiveLabArea, 'key'>>;
  demos?: Record<string, Omit<LiveLabDemo, 'key'>>;
};

export const AREAS: LiveLabArea[] = Object.entries(data.areas ?? {}).map(([key, a]) => {
  if (!a?.title) fail(`area "${key}" needs a title.`);
  if (a.series && !SERIES[a.series]) fail(`area "${key}" uses series "${a.series}", which isn't in series.yaml.`);
  return { ...a, key, description: a.description ?? '' };
});

export const DEMOS: LiveLabDemo[] = Object.entries(data.demos ?? {}).map(([key, d]) => {
  if (!d?.title) fail(`"${key}" needs a title.`);
  if (!AREAS.some((a) => a.key === d.area)) fail(`"${key}" has area "${d.area}", which isn't listed under areas.`);
  if (d.status !== 'live' && d.status !== 'planned') fail(`"${key}" has status "${d.status}". Use live or planned.`);
  return { ...d, key, summary: d.summary ?? '' };
});

export const DEMO_KEYS = DEMOS.map((d) => d.key);
export const demoByKey = (key: string) => DEMOS.find((d) => d.key === key);
