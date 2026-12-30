import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { TYPE_KEYS, TOPIC_KEYS, SERIES_KEYS } from './lib/taxonomy';
import { DEMO_KEYS } from './lib/livelab';
import { pictureExists } from './lib/pictures';
import { publicFileExists } from './lib/site-files';

const allowed = (keys: readonly string[]) => `Allowed values: ${keys.join(', ')}`;
const topic = z.enum(TOPIC_KEYS, {
  error: `Unknown topic. Add it to src/data/taxonomy.yaml first. ${allowed(TOPIC_KEYS)}`,
});
const seriesKey = z.string().refine((k) => SERIES_KEYS.includes(k), {
  message: `Unknown series. Add it to src/data/series.yaml first. ${allowed(SERIES_KEYS)}`,
});

const livelabKey = z.string().refine((k) => DEMO_KEYS.includes(k), {
  message: `Unknown LiveLab entry. Add it to src/data/livelab.yaml first. ${allowed(DEMO_KEYS)}`,
});

// Where in a source a citation points to. Numbers are allowed for convenience.
const locator = {
  chapter: z.union([z.string(), z.number()]).transform(String).optional(),
  pages: z.union([z.string(), z.number()]).transform(String).optional(),
  note: z.string().optional(),
};

/**
 * A source cited by a post: either a book on the bookshelf, by its file name,
 * or any other source (paper, article, course, website) written out in full.
 */
const citation = z.union(
  [
    z.object({ book: reference('books'), ...locator }).strict(),
    z
      .object({
        title: z.string(),
        authors: z.array(z.string()).min(1),
        year: z.number().int().optional(),
        /** Journal, conference, publisher, course, or site. */
        venue: z.string().optional(),
        url: z.url().optional(),
        doi: z.string().optional(),
        ...locator,
      })
      .strict(),
  ],
  {
    error:
      'Each reference needs either "book: <book-file-name>" or "title" and "authors". Optional: chapter, pages, note, and for non-books year, venue, url, doi.',
  },
);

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

        /** "owner/repo", or "owner/repo/path/to/folder" for a folder inside a repo. */
        github: z
          .string()
          .regex(
            /^[\w.-]+\/[\w.-]+(\/[\w.-]+)*$/,
            'Write the repo as "owner/repo" or "owner/repo/path", e.g. "jaeinCha/robotics-algorithms/planning/astar".',
          )
          .optional(),
        /** The post's LiveLab entry, by its key in src/data/livelab.yaml. */
        livelab: livelabKey.optional(),
        /** Sources cited by the post, listed under References at the end. */
        references: z.array(citation).default([]),
        /** Any other links, shown as buttons under the title. */
        links: z.array(z.object({ label: z.string(), url: z.url() }).strict()).default([]),
        demo: z.url().optional(),
        paper: z.url().optional(),
        /** A book on the bookshelf this post is about, by its file name. */
        book: reference('books').optional(),

        status: z.enum(['in-progress', 'complete']).optional(),
        /** Projects: when the work happened, e.g. "Aug 2024 – May 2025". Shown instead of the date. */
        period: z.string().optional(),
        /** Projects: the course, lab, or role it was part of. */
        role: z.string().optional(),
        /** Projects: a report or paper as a PDF in public/. */
        report: z
          .object({
            file: z.string().refine((f) => f.startsWith('/') && publicFileExists(f), {
              message: 'report.file should be a file in public/, starting with /, like /docs/thesis.pdf',
            }),
            label: z.string().default('Report (PDF)'),
          })
          .strict()
          .optional(),
        thumbnail: image().optional(),
        /** Dithered picture: a <key> in public/images/dither/ (see src/lib/pictures.ts). Used instead of the thumbnail. */
        picture: z.string().refine(pictureExists, { message: 'No picture with this key in public/images/dither/.' }).optional(),
        /** Projects: show as the large card on the Portfolio page. Needs a hero-size picture. */
        featured: z.boolean().default(false),
        /** Posts with a 3D simulation get the "Dithered view" switch at the top. */
        simulation: z.boolean().default(false),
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
        for (const field of ['status', 'period', 'role', 'report'] as const) {
          if (post[field] && post.type !== 'project') issue(field, `${field} only applies to posts with type: project.`);
        }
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
        /** Sets how thick the 3D book is. */
        pages: z.number().int().positive().optional(),
        isbn: z.string().optional(),
        link: z.url().optional(),
        /** The book as a PDF, used only by `npm run pdf-cover` to make a cover. Not shown on the site. */
        pdf: z
          .union([z.url(), z.string().regex(/^\/.+\.pdf$/i)], {
            error: 'pdf should be a URL or a path inside public/ starting with /, like /docs/book.pdf',
          })
          .optional(),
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
