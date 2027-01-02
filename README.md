# jaeincha.github.io

Personal site: robotics study notes, paper reviews, projects, a journal, and a
bookshelf. Built with [Astro](https://astro.build) and deployed to GitHub Pages.

## Files you'll edit most

| What | Where |
|---|---|
| **Types and topics** (menus and filter buttons) | [`src/data/taxonomy.yaml`](src/data/taxonomy.yaml) |
| **Series** | [`src/data/series.yaml`](src/data/series.yaml) |
| Bio, social links, file locations | [`src/data/site.ts`](src/data/site.ts) |
| **Labs, teams, schools** (About page) | [`src/data/affiliations.yaml`](src/data/affiliations.yaml) |
| **Skill map** (home page) | [`src/data/skills.yaml`](src/data/skills.yaml) |
| **LiveLab algorithms list** | [`src/data/livelab.yaml`](src/data/livelab.yaml) |
| Your to-do list for the site | [`TODO.md`](TODO.md) |
| Profile photo, drawn pictures | `public/images/`, `public/images/dither/` |
| Resume and CV PDFs | `public/docs/` |
| Posts | `src/content/posts/` |
| Books | `src/content/books/` (covers in `src/content/books/covers/`) |
| Templates to copy | `templates/post.md`, `templates/book.md` |
| Styles | `src/styles/global.css` |
| Code block settings | `ec.config.mjs` |
| Formatting reference | `src/content/posts/writing-guide.mdx` (a draft, visible in `npm run dev`) |
| LiveLab post example | `src/content/posts/livelab/planning/astar.mdx` |
| Algorithm code (submodule) | `algorithms/` → [`jaeinCha/robotics-algorithms`](https://github.com/jaeinCha/robotics-algorithms) |
| Robot learning code and results (submodule) | `learning/` → [`jaeinCha/robot-learning`](https://github.com/jaeinCha/robot-learning) |

## Local preview

Requires Node 22.12 or newer.

```sh
npm install        # once
npm run dev        # http://localhost:4321, includes drafts
npm run build      # the same build GitHub runs; fails on invalid posts
npm run preview    # serves the build; use this to try search
npm run test:livelab   # checks the LiveLab demos against the Python/C++ code and results
```

When cloning this repo fresh, include the submodules:

```sh
git clone --recurse-submodules https://github.com/jaeinCha/jaeinCha.github.io.git
# or, in an existing clone:
git submodule update --init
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

## Writing posts

Posts are Markdown (`.md`) or MDX (`.mdx`). Use `.mdx` when a post embeds a
notebook. The draft post `src/content/posts/writing-guide.mdx` shows every
feature with its source; open it in `npm run dev`.

- **Math:** `$...$` inline, and `$$` on their own lines around display math.
  Rendered with KaTeX when the site is built.
- **Code:** fenced code blocks with a language, such as ` ```python `. Options
  after the language: `title="file.py"`, `{2-4}` to highlight lines,
  `showLineNumbers`, `ins={3}` and `del={2}` for added and removed lines, and
  `collapse={1-5}` to fold lines. Every block has a copy button.
- **Diagrams:** a ` ```mermaid ` block becomes a diagram.
- **Notebooks:** put the `.ipynb` file anywhere under `src/content/posts/` and
  add `<Notebook src="path/from/posts/folder.ipynb" />` to an `.mdx` post. No
  import line is needed. Save the notebook with its outputs, since outputs aren't
  re-run. Add `hideCode` to show only text and outputs. Each notebook gets
  Download, View on GitHub, and Open in Colab links; the last two work once the
  notebook is pushed.
- **Images:** put them next to the post and use a relative path,
  `![Alt text](./images/figure.png)`.

## References

List the sources a post draws on under `references:` in its front matter.
They appear as a short **Sources** line under the post's tags, and in full
under **References** at the end of the post.

```yaml
references:
  # A book on your bookshelf, by its file name in src/content/books/.
  - book: probabilistic-robotics
    chapter: 3            # "3" shows as "Chapter 3"; or write "Section 3.2"
    pages: 40–52          # optional
  # Anything else: a paper, article, course, or website.
  - title: "A Formal Basis for the Heuristic Determination of Minimum Cost Paths"
    authors: [Peter E. Hart, Nils J. Nilsson, Bertram Raphael]
    venue: IEEE Transactions on Systems Science and Cybernetics
    year: 1968
    doi: 10.1109/TSSC.1968.300136   # or url: https://...
    note: The original A* paper.     # optional
```

Book references link to your book review page, and the book's page lists the
posts that cite it under "Related writing". For inline citations in the text,
use footnotes (`[^1]`).

## LiveLab

LiveLab (`/livelab/`) collects robotics algorithms implemented from scratch,
each with three parts:

- **Code** in the [`robotics-algorithms`](https://github.com/jaeinCha/robotics-algorithms)
  repo, in Python and C++, tested against shared test cases. The repo is
  included here as a git submodule in `algorithms/`.
- **A post** with `type: implementation`, in a LiveLab series (for example
  `livelab-planning`), with `livelab: <key>` in its front matter.
- **An interactive demo**: a TypeScript version of the algorithm in
  `src/livelab/`, tested against the same cases (`npm run test:livelab`), and
  a demo component in `src/components/demos/`.

`src/data/livelab.yaml` lists every algorithm, live or planned, and the
LiveLab page is built from it. In an `.mdx` post, no import lines are needed:

```mdx
<LiveDemo name="astar" />

<CodeTabs
  python="planning/astar/python/astar.py"
  cpp="planning/astar/cpp/astar.hpp"
  region="core"
/>
```

`CodeTabs` reads files straight from the submodule, so the post always matches
the repo. Add `repo="learning"` to read from the robot-learning repo instead. `region` shows only the lines between `[region core]` and
`[endregion]` comments in the code. The A* post
(`src/content/posts/livelab/planning/astar.mdx`) is the example to copy.

### Robot learning

The robot-learning repo trains control policies with PPO (written from
scratch in NumPy) in MuJoCo and PyBullet, with Isaac Lab planned. The site
reads its results straight from the `learning/` submodule:

- `<LiveDemo name="ppo" />`: the cart-pole running in MuJoCo in the browser,
  driven by the trained policies (`learning/results/*/seed0/policy.json`).
  MuJoCo (about 11 MB) only downloads when a visitor presses Start.
- `<TrainingCurve variants={['mujoco', 'pybullet']} />`: training curves.
- `<TransferTable columns={['mujoco', 'pybullet']} />`: test results. Add
  `metric="never_fell"` or `metric="upright_time"` for the pushed tests, and
  `perSeed` for one row per seed.

After retraining in the robot-learning repo (run `python scripts/evaluate.py`
and `python scripts/export_assets.py` there too), push it and update the
submodule here.

### Setting up the submodules (once)

Do this for `robotics-algorithms` (folder `algorithms`) and for
`robot-learning` (folder `learning`).

(1) Create an empty GitHub repo with the repo's name (no README).
(2) Push the folder to it:

```sh
cd path/to/robotics-algorithms        # or path/to/robot-learning
git init -b main && git add . && git commit -m "Initial commit"
git remote add origin https://github.com/jaeinCha/robotics-algorithms.git   # or robot-learning.git
git push -u origin main
```

(3) Add it to this repo as a submodule:

```sh
cd path/to/jaeinCha.github.io
git submodule add https://github.com/jaeinCha/robotics-algorithms.git algorithms
git submodule add https://github.com/jaeinCha/robot-learning.git learning
git commit -m "Add code repos as submodules"
```

(4) Publish the posts that depend on them by deleting their `draft: true`
lines: the A* post, the PPO post, and "One Task, Three Simulators, Part 1".

### Updating after changes to the algorithms repo

The site pins each submodule to a specific commit. After pushing changes to
one of the repos, move the site to the new commit:

```sh
git submodule update --remote algorithms     # or learning
git add algorithms && git commit -m "Update algorithms" && git push
```

### Adding an algorithm

(1) Add it to the algorithms repo (see that repo's README) and push.
(2) Update the submodule here, as above.
(3) Port it to TypeScript in `src/livelab/<name>.ts` with a test in
`src/livelab/<name>.test.ts` that reads the shared cases.
(4) Build the demo component in `src/components/demos/` and register it in
`src/livelab/demos.ts`.
(5) Set its entry to `status: live` in `src/data/livelab.yaml`.
(6) Write the post, copying the A* post's front matter. If the area's series
doesn't exist yet, add it to `series.yaml` and to the area in `livelab.yaml`.

## Comments

Comments use [giscus](https://giscus.app), which stores them in the repo's
GitHub Discussions. Visitors sign in with GitHub to comment. They stay off until
you set them up:

1. In the repository, open **Settings → General → Features** and turn on
   **Discussions**.
2. Install the giscus app on the repository:
   https://github.com/apps/giscus
3. In the repo's **Discussions** tab, create a category named **Comments**. The
   **Announcement** type is best, so only giscus and you can start threads.
4. Go to https://giscus.app, enter `jaeinCha/jaeinCha.github.io`, choose the
   **Comments** category, and scroll to "Enable giscus". Copy the values of
   `data-repo-id` and `data-category-id`.
5. Paste them into `GISCUS` in `src/data/site.ts`, then commit and push.

Comments appear at the bottom of posts and book reviews.

## Adding a topic, type, or series

- **Featured topic:** add a line under a heading in `src/data/taxonomy.yaml`,
  such as `slam: SLAM` under `Core robotics`. Keys are lowercase words joined by
  hyphens. Featured topics appear in the filter buttons
  once a post uses them.
- **Other topic:** add it under `more-topics:` at the bottom of
  `taxonomy.yaml`. It works like any topic on posts and books and is listed in
  the Index, but stays out of the filter buttons. Move a line
  between the two sections to feature it or not.
- **Topic group:** add a new heading in `taxonomy.yaml` with topics under it.
- **Series:** add an entry to `src/data/series.yaml`. It appears on the
  Series page right away.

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
   the title, authors, publisher, year, and page count filled in. To choose the file name
   yourself:
   ```sh
   npm run add-book 9780262201629 -- --name probabilistic-robotics
   ```
3. Open the new file and fill in:
   - `topics`, replacing `TODO` (required)
   - `status`: `reading`, `finished`, `want-to-read`, or `paused`
   - `started` and `finished` dates. The home page shelf puts the most recently
     started book on the left.
   - `pages`, if it's missing: it sets how thick the 3D book is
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

**Books that are PDFs** (course notes, free textbooks): add a `pdf:` line with
the PDF's URL, or a path inside `public/` such as `/docs/book.pdf`. The site
doesn't link to it; it's only there so you can use the first page as the cover:
```sh
npm run pdf-cover rob501-textbook   # or with no name: every book with pdf: and no cover:
```
This saves `src/content/books/covers/<name>.jpg` and sets the `cover:` line.
Commit the image. To redo it, delete the `cover:` line and run it again.

**Linking posts to a book:** add `book: <file-name>` to a post's front matter.
The post then links to the book, and the book's page lists the post under
"Related writing".

## Photo, resume, and CV

Drop the files in with these exact names, then commit and push:

| File | Used for |
|---|---|
| `public/images/profile.jpg` | Photo on the About page. The site adds the film look; keep the original file here. Square, at least 400×400. |
| `public/docs/resume.pdf` | Resume, shown and downloadable on the Resume & CV page. |
| `public/docs/cv.pdf` | CV, shown below the resume on the same page. |

Until a file exists, the site leaves out the photo and the resume or CV links.
The browser tab icon is `public/favicon.svg`. To use other file names, change the paths in
`FILES` in `src/data/site.ts`.

## About page

The About page lists your affiliations from `src/data/affiliations.yaml`: labs
and project teams under **Research**, schools and departments under
**Education**. Each entry has a name, organization, role, years, link, and a
short note. Headings become page sections, so you can rename them or add more,
such as **Work**.

## Pictures

Drawn pictures are 1-bit dithered PNGs in `public/images/dither/`, named
`<name>-<size>-<ink>.png`: `card` is 372×248, `wide` is 568×320, and `hero` is
1160×560. Each comes in `bw` and `blue` at night, for dark mode, and `bw-day` and
`blue-day` in daylight, for light mode. A post uses one with `picture: <name>`. They're
shown pixel for pixel, so export them at exactly these sizes.

Book covers and the profile photo get film color and grain when the site builds.
Add the plain image; `src/lib/film.ts` does the rest.

The opening animation plays once per visit. Open `/?intro` to see it again.

## Index page

`/keywords/` lists every topic used by a post or book, featured or not, under
its first letter like the index at the back of a book. Each entry links to its
posts and books. It updates on its own as you add posts and topics.

## Portfolio page

`/portfolio/` lists every post with `type: project` (`/projects/` redirects there).
Projects show as cards by default, with a button to switch to a list. The site
remembers each visitor's choice. Set `picture:` to use
a drawn picture (see Pictures below), or `thumbnail: ./images/thumb.png` for an
ordinary image. `featured: true` gives a project the large card on desktop.

Optional fields for a project post:

```yaml
period: Aug 2024 – May 2025        # shown instead of the date
role: Undergraduate thesis          # course, lab, or role
status: complete                    # planned, in-progress, complete
github: owner/repo                  # Source button
report: { file: /docs/thesis.pdf, label: Thesis (PDF) }   # a PDF in public/
links:                               # any other links, on any type of post
  - { label: OAKTrust, url: https://example.org }
```

Demos for project posts are in `src/components/portfolio/`; the models behind
them, with tests, are in `src/portfolio/`. The warehouse robot's are in
`src/manipulator/`: `robot.ts` holds its geometry, `model.ts` builds the MuJoCo
model from it, `perception.ts` finds the boxes,
`gripper.ts` models suction, `warehouse.ts` runs the task, `view.ts` draws it with
three.js, and `console.ts` draws the plots. After changing how the robot behaves, run
`npm run robot-trials` (about 15 minutes) to refresh the post's results table. Import a demo at the top of an `.mdx`
post.

## Skill map

The skill map on the home page comes from `src/data/skills.yaml`: groups of
skills, and the work that used them. Add a skill to a group, then list it under
the work where you used it. Skills linked to work are marked with a dot.

## Build checks

The build stops, naming the file and field, when:

- a post or book uses a type, topic, or series that isn't defined
- a journal post lists other topics, or a non-journal post uses the journal topic
- `series` is set without `seriesPart`, or the reverse
- two posts claim the same part of a series
- `status`, `period`, `role`, or `report` is set on a post that isn't a project, or
  the report's file isn't in `public/`
- `skills.yaml` lists a skill twice, or work uses a skill that isn't in a group
- a post's `livelab` key isn't in `livelab.yaml`, a `live` entry has no demo
  component, or a reference is malformed or names a book that doesn't exist
- `<CodeTabs>` points to a file or region that isn't in the submodule
- a rating isn't a multiple of 0.5 between 0 and 5
- a book's `finished` date is before its `started` date
- `taxonomy.yaml` or `series.yaml` has a malformed key or entry

## Deployment

Every push to `main` runs `.github/workflows/deploy.yml`, which checks out the
algorithms submodule, runs the LiveLab tests, then builds the site and
publishes it to https://jaeincha.github.io. In the repository's
**Settings → Pages**, **Source** must be set to **GitHub Actions**.

## Design

The look is based on film cameras, retro devices, and 1-bit dithering. The first
version's layout and interface were inspired by
[Tania Rascia's website](https://www.taniarascia.com)
([source](https://github.com/taniarascia/taniarascia.com), MIT License).
See [CREDITS.md](CREDITS.md) for details and other credits.
