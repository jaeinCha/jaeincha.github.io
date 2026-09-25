# jaeincha.github.io

Personal site: robotics study notes, paper reviews, projects, a journal, and a
bookshelf. Built with [Astro](https://astro.build) and deployed to GitHub Pages.

## Files you'll edit most

| What | Where |
|---|---|
| **Types and topics** (menus and filter buttons) | [`src/data/taxonomy.yaml`](src/data/taxonomy.yaml) |
| **Series** | [`src/data/series.yaml`](src/data/series.yaml) |
| Bio, timeline, social links, file locations | [`src/data/site.ts`](src/data/site.ts) |
| **Labs, teams, schools** (About page) | [`src/data/affiliations.yaml`](src/data/affiliations.yaml) |
| Profile photo, site icon | `public/images/` |
| Resume and CV PDFs | `public/docs/` |
| Posts | `src/content/posts/` |
| Books | `src/content/books/` (covers in `src/content/books/covers/`) |
| Templates to copy | `templates/post.md`, `templates/book.md` |
| Styles | `src/styles/global.css` |

## Local preview

Requires Node 22.12 or newer.

```sh
npm install        # once
npm run dev        # http://localhost:4321, includes drafts
npm run build      # the same build GitHub runs; fails on invalid posts
npm run preview    # serves the build; use this to try search
```

Search is built from the finished site, so it only works after `npm run build`,
not in `npm run dev`.

## Adding a post

1. Copy `templates/post.md` into `src/content/posts/`. Subfolders are fine and
   become part of the URL: `src/content/posts/rob501/03-least-squares.md` is
   published at `/posts/rob501/03-least-squares/`.
2. Fill in the front matter:
   - `type`: one of the types in `taxonomy.yaml`.
   - `topics`: one or more topics from `taxonomy.yaml`. Journal posts skip this
     line; they get the journal topic automatically.
   - To add the post to a series, set `series` and `seriesPart`. Any type can be
     part of a series, including projects.
3. Preview with `npm run dev`, then commit and push.

Set `draft: true` to keep a post off the published site while you work on it.
Drafts are still visible to anyone reading the repository on GitHub, so keep
anything private out of the repo entirely.

## Adding a topic, type, or series

- **Topic:** add a line under a heading in `src/data/taxonomy.yaml`, such as
  `slam: SLAM` under `Core robotics`. Keys are lowercase words joined by
  hyphens. The topic shows up in the menu and filter buttons once a post uses it.
- **Topic group:** add a new heading in `taxonomy.yaml` with topics under it.
- **Series:** add an entry to `src/data/series.yaml`. It appears in the Series
  menu right away.

## Adding a book

1. Find the book's ISBN (on the back cover, the copyright page, or the
   publisher's site). Either the 10- or 13-digit form works, with or without
   hyphens.
2. Run:
   ```sh
   npm run add-book 9780262201629
   ```
   This looks the book up on Open Library, saves the cover to
   `src/content/books/covers/`, and creates `src/content/books/<title>.md` with
   the title, authors, publisher, and year filled in. To choose the file name
   yourself:
   ```sh
   npm run add-book 9780262201629 -- --name probabilistic-robotics
   ```
3. Open the new file and fill in:
   - `topics`, replacing `TODO` (required)
   - `status`: `reading`, `finished`, `want-to-read`, or `paused`
   - `started` and `finished` dates
   - `rating`: 0 to 5 in steps of 0.5
   - `recommended: true` for books you recommend
   - `summary`: a line or two for the list view
   - Your review or notes, below the `---` line
4. Check it with `npm run dev`, then commit and push. Commit the cover image too.

**If the lookup fails** (the ISBN isn't on Open Library, or you're offline), the
command still creates the file, with `TODO` placeholders for you to fill in by
hand. For the cover, save any image into `src/content/books/covers/` and point
the `cover:` line at it, for example `cover: ./covers/my-book.jpg`. Without a
cover image, the site draws a plain cover from the title.

**Linking posts to a book:** add `book: <file-name>` to a post's front matter.
The post then links to the book, and the book's page lists the post under
"Related writing".

## Photo, icon, resume, and CV

Drop the files in with these exact names, then commit and push:

| File | Used for |
|---|---|
| `public/images/profile.jpg` | Photo on the home page. Square, at least 400×400. |
| `public/images/icon.png` | Small image next to your name in the sidebar, and the browser tab icon. Square PNG, at least 128×128. |
| `public/docs/resume.pdf` | Resume, shown and downloadable on the Resume & CV page. |
| `public/docs/cv.pdf` | CV, shown below the resume on the same page. |

Until a file exists, the site shows your initials in place of the images and
leaves out the resume or CV links. To use other file names, change the paths in
`FILES` in `src/data/site.ts`.

## About page

The About page lists your affiliations from `src/data/affiliations.yaml`: labs
and project teams under **Research**, schools and departments under
**Education**. Each entry has a name, organization, role, years, link, and a
short note. Headings become page sections, so you can rename them or add more,
such as **Work**.

## Index page

`/keywords/` lists every type, topic, and series alphabetically with post and
book counts, like the index at the back of a book. It updates on its own as you
add posts and topics.

## Build checks

The build stops, naming the file and field, when:

- a post or book uses a type, topic, or series that isn't defined
- a journal post lists other topics, or a non-journal post uses the journal topic
- `series` is set without `seriesPart`, or the reverse
- two posts claim the same part of a series
- `status` is set on a post that isn't a project
- a rating isn't a multiple of 0.5 between 0 and 5
- a book's `finished` date is before its `started` date
- `taxonomy.yaml` or `series.yaml` has a malformed key or entry

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the site
and publishes it to https://jaeincha.github.io. In the repository's
**Settings → Pages**, **Source** must be set to **GitHub Actions**.

## Design

The layout and interface are inspired by
[Tania Rascia's website](https://www.taniarascia.com)
([source](https://github.com/taniarascia/taniarascia.com), MIT License).
See [CREDITS.md](CREDITS.md) for details and other credits.
