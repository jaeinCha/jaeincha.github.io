import { getCollection, type CollectionEntry } from 'astro:content';
import { SERIES, TOPIC_GROUPS, TYPES } from './taxonomy';

export type Post = CollectionEntry<'posts'>;

let cache: Promise<Post[]> | undefined;

/** Published posts, newest first. Drafts are included only in dev. */
export function getPosts(): Promise<Post[]> {
  cache ??= getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft).then((posts) => {
    posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
    checkSeriesParts(posts);
    return posts;
  });
  return cache;
}

export const postUrl = (post: Post | string) => `/posts/${typeof post === 'string' ? post : post.id}/`;

/** Posts in a series, in part order. */
export function seriesPosts(posts: Post[], key: string): Post[] {
  return posts
    .filter((p) => p.data.series === key)
    .sort((a, b) => (a.data.seriesPart ?? 0) - (b.data.seriesPart ?? 0));
}

/** Fails the build if two posts claim the same part of a series. */
function checkSeriesParts(posts: Post[]) {
  const seen = new Map<string, string>();
  for (const p of posts) {
    if (!p.data.series) continue;
    const slot = `${p.data.series}#${p.data.seriesPart}`;
    const other = seen.get(slot);
    if (other) {
      throw new Error(
        `Series "${p.data.series}" has two posts marked part ${p.data.seriesPart}: "${other}" and "${p.id}". Give each post its own seriesPart.`,
      );
    }
    seen.set(slot, p.id);
  }
}

export function count<K extends string>(items: K[][]): Map<K, number> {
  const m = new Map<K, number>();
  for (const keys of items) for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

/** Types that have posts, in taxonomy order. */
export function typeMenu(posts: Post[]) {
  const n = count(posts.map((p) => [p.data.type]));
  return Object.entries(TYPES)
    .filter(([k]) => n.has(k))
    .map(([key, label]) => ({ key, label, count: n.get(key)! }));
}

/**
 * Topics that have posts, grouped as in taxonomy.yaml.
 * Journal is also a type, so the filter row leaves it out (includeJournal: false)
 * while the sidebar lists it on its own.
 */
export function topicMenu(posts: Post[], { includeJournal = false } = {}) {
  const n = count(posts.map((p) => p.data.topics));
  return TOPIC_GROUPS.map((g) => ({
    label: g.label,
    topics: g.topics
      .filter((t) => n.has(t.key) && (includeJournal || t.key !== 'journal'))
      .map((t) => ({ ...t, count: n.get(t.key)! })),
  })).filter((g) => g.topics.length > 0);
}

export function seriesMenu(posts: Post[]) {
  const n = count(posts.map((p) => (p.data.series ? [p.data.series] : [])));
  return Object.entries(SERIES).map(([key, s]) => ({ key, label: s.title, count: n.get(key) ?? 0 }));
}

export const formatDate = (d: Date, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  d.toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });

/** A date like the stamp on a film photo: ’26 12 29. */
export const stamp = (d: Date) => `’${d.toISOString().slice(2, 10).replaceAll('-', ' ')}`;
