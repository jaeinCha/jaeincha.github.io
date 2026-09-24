import { getCollection, type CollectionEntry } from 'astro:content';
import { SERIES, type SeriesKey } from '../data/series';
import { TOPICS, TOPIC_GROUPS, type Topic } from '../data/taxonomy';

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

export const postUrl = (post: Post) => `/posts/${post.id}/`;

/** Posts in a series, in part order. */
export function seriesPosts(posts: Post[], key: SeriesKey): Post[] {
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

export function countBy<K extends string>(posts: Post[], keysOf: (p: Post) => K | K[] | undefined) {
  const counts = new Map<K, number>();
  for (const p of posts) {
    const keys = keysOf(p);
    for (const k of Array.isArray(keys) ? keys : keys ? [keys] : []) {
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  return counts;
}

/** Topics that have at least one post, grouped for the Posts menu. */
export function topicMenu(posts: Post[]) {
  const counts = countBy(posts, (p) => p.data.topics);
  return Object.entries(TOPIC_GROUPS)
    .map(([group, label]) => ({
      label,
      topics: (Object.keys(TOPICS) as Topic[])
        .filter((t) => TOPICS[t].group === group && counts.has(t))
        .map((t) => ({ key: t, label: TOPICS[t].label, count: counts.get(t)! })),
    }))
    .filter((g) => g.topics.length > 0);
}

export function seriesMenu(posts: Post[]) {
  const counts = countBy(posts, (p) => p.data.series);
  return (Object.keys(SERIES) as SeriesKey[]).map((key) => ({
    key,
    label: SERIES[key].title,
    count: counts.get(key) ?? 0,
  }));
}

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
