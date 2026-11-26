/**
 * Loads src/data/taxonomy.yaml and src/data/series.yaml and checks their shape.
 * Everything else in the site reads tags and series through this module.
 */
import { parse } from 'yaml';
import taxonomyRaw from '../data/taxonomy.yaml?raw';
import seriesRaw from '../data/series.yaml?raw';

const KEY = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function fail(file: string, msg: string): never {
  throw new Error(`src/data/${file}: ${msg}`);
}

function checkKey(file: string, key: string) {
  if (!KEY.test(key)) fail(file, `"${key}" isn't a valid key. Use lowercase words joined by hyphens, like "motion-planning".`);
}

/* ---------- Types and topics ---------- */

interface TaxonomyFile {
  types: Record<string, string>;
  topics: Record<string, string | Record<string, string>>;
  'more-topics'?: Record<string, string> | null;
}

const tax = parse(taxonomyRaw) as TaxonomyFile;
if (!tax?.types || !tax?.topics) fail('taxonomy.yaml', 'needs both a "types:" and a "topics:" section.');

export const TYPES: Record<string, string> = tax.types;
for (const k of Object.keys(TYPES)) checkKey('taxonomy.yaml', k);
if (!TYPES.journal) fail('taxonomy.yaml', 'the "journal" type is required.');

export interface TopicGroup {
  /** null for a standalone topic such as Journal. */
  label: string | null;
  topics: { key: string; label: string }[];
}

export const TOPIC_GROUPS: TopicGroup[] = [];
export const TOPICS: Record<string, string> = {};

for (const [name, value] of Object.entries(tax.topics)) {
  if (typeof value === 'string') {
    checkKey('taxonomy.yaml', name);
    TOPICS[name] = value;
    TOPIC_GROUPS.push({ label: null, topics: [{ key: name, label: value }] });
  } else {
    const topics = Object.entries(value ?? {}).map(([key, label]) => {
      checkKey('taxonomy.yaml', key);
      if (TOPICS[key]) fail('taxonomy.yaml', `topic "${key}" is listed twice.`);
      TOPICS[key] = label;
      return { key, label };
    });
    TOPIC_GROUPS.push({ label: name, topics });
  }
}
if (!TOPICS.journal) fail('taxonomy.yaml', 'the "journal" topic is required.');

/** Topics shown in the sidebar and filter buttons. */
export const FEATURED_TOPICS = new Set(Object.keys(TOPICS));

for (const [key, label] of Object.entries(tax['more-topics'] ?? {})) {
  checkKey('taxonomy.yaml', key);
  if (typeof label !== 'string') fail('taxonomy.yaml', `"${key}" under more-topics needs a label, like "${key}: Label".`);
  if (TOPICS[key]) fail('taxonomy.yaml', `topic "${key}" is listed twice.`);
  TOPICS[key] = label;
}

export const TYPE_KEYS = Object.keys(TYPES) as [string, ...string[]];
export const TOPIC_KEYS = Object.keys(TOPICS) as [string, ...string[]];

/* ---------- Series ---------- */

export interface SeriesInfo {
  title: string;
  description: string;
  status: 'active' | 'complete' | 'planned';
  repo?: string;
}

export const SERIES: Record<string, SeriesInfo> = parse(seriesRaw) ?? {};
for (const [key, s] of Object.entries(SERIES)) {
  checkKey('series.yaml', key);
  if (!s?.title) fail('series.yaml', `series "${key}" needs a title.`);
  if (!['active', 'complete', 'planned'].includes(s.status)) {
    fail('series.yaml', `series "${key}" has status "${s.status}". Use active, complete, or planned.`);
  }
  s.description ??= '';
}
export const SERIES_KEYS = Object.keys(SERIES);

export const SERIES_STATUS_LABEL = { active: 'In progress', complete: 'Complete', planned: 'Planned' } as const;
