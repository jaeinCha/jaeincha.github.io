import { parse } from 'yaml';
import raw from '../data/affiliations.yaml?raw';

export interface Affiliation {
  name: string;
  organization?: string;
  role?: string;
  years?: string;
  url?: string;
  note?: string;
}

const data = (parse(raw) ?? {}) as Record<string, Affiliation[] | null>;

export const AFFILIATIONS = Object.entries(data).map(([heading, entries]) => {
  (entries ?? []).forEach((e, i) => {
    if (!e?.name) throw new Error(`src/data/affiliations.yaml: entry ${i + 1} under "${heading}" needs a name.`);
  });
  return { heading, entries: entries ?? [] };
});
