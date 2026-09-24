import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { TYPE_KEYS, TOPIC_KEYS, SOURCE_KEYS } from './data/taxonomy';
import { SERIES_KEYS } from './data/series';

const allowed = (keys: readonly string[]) => `Allowed values: ${keys.join(', ')}`;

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

        // The four tag families.
        type: z.enum(TYPE_KEYS, { error: `Unknown type. ${allowed(TYPE_KEYS)}` }),
        topics: z
          .array(z.enum(TOPIC_KEYS, { error: `Unknown topic. ${allowed(TOPIC_KEYS)}` }))
          .min(1, 'Give the post at least one topic.'),
        source: z.enum(SOURCE_KEYS, { error: `Unknown source. ${allowed(SOURCE_KEYS)}` }),
        series: z
          .enum(SERIES_KEYS, { error: `Unknown series. Add it to src/data/series.ts first. ${allowed(SERIES_KEYS)}` })
          .optional(),
        seriesPart: z.number().int().positive().optional(),

        // Links and project details.
        github: z
          .string()
          .regex(/^[\w.-]+\/[\w.-]+$/, 'Write the repo as "owner/repo", e.g. "jaeinCha/my-project".')
          .optional(),
        paper: z.url().optional(),
        status: z.enum(['in-progress', 'complete']).optional(),
        thumbnail: image().optional(),

        /** Drafts show up in `npm run dev` but are left out of the published site. */
        draft: z.boolean().default(false),
      })
      .superRefine((post, ctx) => {
        if (post.series && post.seriesPart === undefined) {
          ctx.addIssue({ code: 'custom', path: ['seriesPart'], message: 'Posts in a series need a seriesPart number.' });
        }
        if (post.seriesPart !== undefined && !post.series) {
          ctx.addIssue({ code: 'custom', path: ['series'], message: 'seriesPart is set, but series is missing.' });
        }
        if (post.status && post.type !== 'project') {
          ctx.addIssue({ code: 'custom', path: ['status'], message: 'status only applies to posts with type: project.' });
        }
      }),
});

export const collections = { posts };
