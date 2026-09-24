# jaeincha.github.io

Personal site: robotics study notes, paper reviews, and projects. Built with [Astro](https://astro.build).

## First-time setup

1. Create a GitHub repo named **`jaeinCha.github.io`** and push this folder to its `main` branch.
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` rebuilds and publishes the site at https://jaeincha.github.io.

To preview locally (Node 22.12 or newer):

```sh
npm install
npm run dev      # http://localhost:4321, includes drafts
npm run build    # the same check GitHub runs; fails on invalid posts
```

## Adding a post

1. Copy `templates/post.md` into `src/content/posts/`. Subfolders are fine and become part of the URL,
   e.g. `src/content/posts/rob501/03-least-squares.md` → `/posts/rob501/03-least-squares/`.
2. Fill in the front matter and write the post in Markdown (`.md`) or MDX (`.mdx`).
3. Run `npm run dev` to preview, then commit and push.

Set `draft: true` to keep a post out of the published site while you work on it.

## Where things live

| To change | Edit |
|---|---|
| Topics, types, sources, and menu groups | `src/data/taxonomy.ts` |
| Series (name, description, repo, status) | `src/data/series.ts` |
| Bio, social links, Labs menu | `src/data/site.ts` |
| Post rules (required fields, validation) | `src/content.config.ts` |
| Styles | `src/styles/global.css` |

Menus build themselves: a topic appears under **Posts** once a post uses it, and every series in
`series.ts` appears under **Series**. Links left as `''` in `site.ts` are hidden on the live site
and shown as "link needed" in local preview.

## Build checks

The build fails, with a message naming the file and field, when a post:

- uses a type, topic, source, or series that isn't defined in `src/data/`
- has `series` without `seriesPart`, or the reverse
- uses the same `seriesPart` as another post in that series
- sets `status` on anything other than a project
