import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { TYPE_KEYS, TOPIC_KEYS, SERIES_KEYS } from './lib/taxonomy';

const allowed = (keys: readonly string[]) => `Allowed values: ${keys.join(', ')}`;
const topic = z.enum(TOPIC_KEYS, {
  error: `Unknown topic. Add it to src/data/taxonomy.yaml first. ${allowed(TOPIC_KEYS)}`,
});
const seriesKey = z.string().refine((k) => SERIES_KEYS.includes(k), {
  message: `Unknown series. Add it to src/data/series.yaml first. ${allowed(SERIES_KEYS)}`,
});

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        date: z.coerce.date(),
        updated: z.coerce.date().optional(),
        /** One or two sentences, shown in post lists and link previews. */
        summary: z.string(),

        type: z.enum(TYPE_KEYS, { error: `Unknown type. ${allowed(TYPE_KEYS)}` }),
        topics: z.array(topic).optional(),
        series: seriesKey.optional(),
        seriesPart: z.number().int().positive().optional(),

        github: z
          .string()
          .regex(/^[\w.-]+\/[\w.-]+$/, 'Write the repo as "owner/repo", e.g. "jaeinCha/my-project".')
          .optional(),
        demo: z.url().optional(),
        paper: z.url().optional(),
        /** A book on the bookshelf this post is about, by its file name. */
        book: reference('books').optional(),

        status: z.enum(['in-progress', 'complete']).optional(),
        thumbnail: image().optional(),
        /** Drafts show up in `npm run dev` but are left out of the published site. */
        draft: z.boolean().default(false),
      })
      .superRefine((post, ctx) => {
        const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
        if (post.type === 'journal') {
          if (post.topics && !(post.topics.length === 1 && post.topics[0] === 'journal')) {
            issue('topics', 'Journal posts always have the journal topic only. Remove the topics line.');
          }
        } else {
          if (!post.topics?.length) issue('topics', 'Give the post at least one topic.');
          if (post.topics?.includes('journal')) issue('topics', 'The journal topic is only for posts with type: journal.');
        }
        if (post.series && post.seriesPart === undefined) issue('seriesPart', 'Posts in a series need a seriesPart number.');
        if (post.seriesPart !== undefined && !post.series) issue('series', 'seriesPart is set, but series is missing.');
        if (post.status && post.type !== 'project') issue('status', 'status only applies to posts with type: project.');
      })
      .transform((post) => ({
        ...post,
        topics: post.type === 'journal' ? ['journal'] : (post.topics ?? []),
      })),
});

const books = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/books' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        subtitle: z.string().optional(),
        authors: z.array(z.string()).min(1, 'List at least one author.'),
        publisher: z.string().optional(),
        year: z.number().int().optional(),
        isbn: z.string().optional(),
        link: z.url().optional(),
        cover: image().optional(),

        status: z.enum(['reading', 'finished', 'want-to-read', 'paused'], {
          error: 'Unknown status. Allowed values: reading, finished, want-to-read, paused',
        }),
        started: z.coerce.date().optional(),
        finished: z.coerce.date().optional(),
        rating: z
          .number()
          .min(0)
          .max(5)
          .multipleOf(0.5, 'Ratings go in steps of 0.5, from 0 to 5.')
          .optional(),
        recommended: z.boolean().default(false),

        topics: z.array(topic).min(1, 'Give the book at least one topic.'),
        series: seriesKey.optional(),
        /** One or two sentences for the list view. Longer notes go in the body. */
        summary: z.string().optional(),
        draft: z.boolean().default(false),
      })
      .superRefine((book, ctx) => {
        if (book.started && book.finished && book.finished < book.started) {
          ctx.addIssue({ code: 'custom', path: ['finished'], message: 'finished is earlier than started.' });
        }
        if (book.topics.includes('journal')) {
          ctx.addIssue({ code: 'custom', path: ['topics'], message: 'The journal topic is only for journal posts.' });
        }
      }),
});

export const collections = { posts, books };
