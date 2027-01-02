# CLAUDE.md

Context for Claude Code working in this repository. Read this first, then
`docs/decisions.md` (why things are the way they are) and `docs/roadmap.md`
(what's done and what's next).

## The project

Jaein Cha's personal website: a robotics tech blog and project portfolio.
Jaein is an M.S. Robotics student at the University of Michigan (started
August 2026); before that, a firmware engineer at IBM and a Computer
Engineering graduate of Texas A&M (minors in mathematics and statistics).

- Site: https://jaeincha.github.io
- Repo: `jaeinCha/jaeinCha.github.io`, deployed by GitHub Actions on every push to `main`
- Stack: Astro 7, static output, no backend. Content is Markdown/MDX in the repo.
- Content: study notes, paper reviews, projects, implementations, journal
  entries, series, a bookshelf of book reviews, and LiveLab (algorithms with
  interactive demos).
- Companion repos, included as git submodules:
  - `algorithms/` → `jaeinCha/robotics-algorithms` (Python + C++
    implementations with shared tests)
  - `learning/` → `jaeinCha/robot-learning` (PPO in NumPy; cart-pole in
    MuJoCo and PyBullet; trained policies and results; Isaac Lab planned)
- Jaein's own running to-do list: `TODO.md`, shared by every session. Read it at
  the start of a session, and update it when finishing or adding work.

The site was built over a long claude.ai conversation in phases. Phases 1
(skeleton) and 2 (content features) are done, plus LiveLab and citations.
Phase 3 (visual redesign) is done; its open items are in `TODO.md`. See `docs/roadmap.md`.

## How to work with Jaein

Test what you changed, once. Run all tests once at the end. Do what I asked. List other ideas at the end, don't do them. For risky changes, check as much as you need.

- **Clear, direct request: do it. Vague request: discuss before proceeding.**
  When discussing, propose the change, list any decisions it involves with a
  recommendation for each, and wait for a go-ahead.
- Ask about anything ambiguous before building. Bring up open questions
  together, numbered, so they can be answered by number.
- When writing sequential steps for Jaein, use the form "(1) ... (2) ..."
  rather than "first ... and then ...".
- Jaein works in **WSL**; the repo lives in the WSL filesystem. Windows files
  are under `/mnt/c/Users/<WindowsUser>/`.
- Jaein commits and pushes; don't commit or push unless asked. When asked for a
  commit message, give a one-line summary plus bullets.

## Commands

Node 22.12 or newer.

```sh
npm install
npm run dev        # http://localhost:4321, shows drafts and "link needed" hints
npm run build      # astro build + pagefind index; fails on invalid content
npm run preview    # serve the build; needed to test search
npm run check      # astro check (types)
npm run robot-trials   # ~15 min; rerun after changing the warehouse robot's behavior
npm run test:livelab   # demos vs. algorithms/ cases and learning/ policies and physics
npm run add-book <isbn> [-- --name file-name]   # create a book entry from Open Library
npm run pdf-cover [book-name]   # cover from page 1 of a book's pdf: (one-time; commit the jpg)
```

Before reporting any change as done: `npm run build`, `npm run check`, and
`npm run test:livelab` must pass with 0 errors. For changes in
`algorithms/` (the robotics-algorithms repo), run `pytest` and the CMake/ctest
build from that folder too. For visual changes, look at the page in a browser
(dev server) at desktop and phone widths, in dark and light mode, and with the Blue switch.

## Where things live

| What | File |
|---|---|
| Types and topics (the tag vocabulary) | `src/data/taxonomy.yaml` |
| Series registry | `src/data/series.yaml` |
| Labs, teams, schools (About page) | `src/data/affiliations.yaml` |
| Bio, social links, file paths, giscus IDs | `src/data/site.ts` |
| Content schema and validation rules | `src/content.config.ts` |
| Loads and checks the YAML files | `src/lib/taxonomy.ts`, `src/lib/affiliations.ts` |
| Post and book helpers (sorting, menus, counts) | `src/lib/posts.ts`, `src/lib/books.ts` |
| Posts | `src/content/posts/` (subfolders become part of the URL) |
| Books and covers | `src/content/books/`, `src/content/books/covers/` |
| Photo, icon, resume, CV | `public/images/`, `public/docs/` |
| All styles | `src/styles/global.css` |
| Menu, footer, page title row | `src/components/Header.astro`, `Footer.astro`, `PageHead.astro` |
| Logo and line icons | `src/assets/` (exported from `../redesign-source/site/export_site.py`), `src/components/LineIcon.astro` |
| Dithered pictures | `public/images/dither/`, `src/lib/pictures.ts`, `src/components/DitherPicture.astro` |
| Film look for the photo and covers | `src/lib/film.ts`, served by `src/pages/film/[image].jpg.ts` |
| 3D books | `src/lib/book3d.ts`, `src/scripts/shelf.ts` |
| Intro animation | `src/scripts/intro.ts` (replay with `/?intro`) |
| Film and dithered looks of the live simulation | `src/manipulator/look.ts`, `src/components/SimLook.astro` |
| Markdown pipeline (math, mermaid) | `astro.config.mjs` |
| Code block settings | `ec.config.mjs` |
| LiveLab registry (areas, live/planned algorithms) | `src/data/livelab.yaml`, loaded by `src/lib/livelab.ts` |
| LiveLab TypeScript algorithms and tests | `src/livelab/` |
| Demo components (registered in `src/livelab/demos.ts`) | `src/components/demos/` |
| Embeds for MDX posts | `src/components/LiveDemo.astro`, `CodeTabs.astro`, `Notebook.astro` |
| Portfolio demos (imported directly by their posts) | `src/components/portfolio/` |
| Models behind them, with tests (run by `test:livelab`) | `src/portfolio/` |
| Warehouse robot: model, planning, control, 3D view | `src/manipulator/` (`robot.ts` holds the geometry; the MJCF, kinematics, and planner all read it) |
| Shows a `[region]` of a model's code in a post | `src/components/SourceCode.astro` |
| Skill map | `src/data/skills.yaml`, `src/lib/skills.ts`, `src/components/SkillMap.astro` |
| Citations | `src/lib/references.ts`, `src/components/References.astro` |
| Algorithms repo (submodule) | `algorithms/` |
| Robot learning repo (submodule) | `learning/` (run its `pytest` for changes there) |
| Policy runner and MuJoCo wrapper for the browser | `src/livelab/mlp-policy.ts`, `src/livelab/cartpole-sim.ts` |
| Results components | `src/components/TrainingCurve.astro`, `TransferTable.astro` |
| Templates | `templates/post.md`, `templates/book.md` |
| Formatting reference (draft post) | `src/content/posts/writing-guide.mdx` |
| User-facing docs | `README.md`, `CREDITS.md` |

Pages: `/` home, `/posts/` (+ `/posts/type/<t>/`, `/posts/topic/<t>/`),
`/posts/<slug>/`, `/series/`, `/series/<key>/`, `/portfolio/` (`/projects/` redirects), `/bookshelf/`,
`/bookshelf/<book>/`, `/livelab/`, `/livelab/<demo>/`, `/about/`, `/resume/`,
`/keywords/` (the Index),
`/rss.xml`, `/404`.

## Content model

Everything is a tag; some tags are *featured* as menus.

- **Type**: exactly one per post. `study-note`, `paper-review`, `project`,
  `implementation`, `journal`. All types appear as filter
  buttons. `implementation` is for LiveLab posts, so small algorithms don't
  crowd the Portfolio page.
- **Topics**: one or more per post, keys from `taxonomy.yaml`.
  - Topics under `topics:` are featured: they get filter buttons. They appear once
    a post uses them.
  - Topics under `more-topics:` are not featured: they work on posts and books,
    have their own filtered page, and appear in the Index, but not in the
    filter buttons.
  - `journal` is a standalone topic (no heading). Journal posts write only
    `type: journal`; the topic is added automatically, and the post shows a
    single "Journal" tag. Journal appears once in filters (Type row only).
- **Series**: `series: <key>` + `seriesPart: <n>`. Any type can be a series
  part, including projects (implementations live in series alongside notes).
- **Projects**: `type: project`, optional `status`, `github` (owner/repo),
  `demo` (URL), `thumbnail`, `featured` (the large Portfolio card), `simulation` (adds the
  "Dithered view" switch), `period`, `role`, `report` (`file` in `public/`, `label`).
  Any post can have `picture` (a name in `public/images/dither/`) and `links` (a list of `label` and `url`).
- **Books**: separate collection. Status `reading | finished | want-to-read |
  paused` (all public), `rating` 0 to 5 in 0.5 steps, `recommended: true`,
  `pages` (sets the 3D book's thickness), topics from the same vocabulary, optional `series`. Posts link to a book with
  `book: <file-name>`. Book pages are labeled "Book review".
- **References**: `references:` lists sources, either `{ book: <file>, chapter?,
  pages?, note? }` or `{ title, authors, year?, venue?, url?, doi?, chapter?,
  pages?, note? }`. Shown as a "Sources" line under the tags and a numbered
  References section at the end; book pages list posts that cite them.
- **LiveLab posts**: `type: implementation`, `series: livelab-<area>`,
  `livelab: <key>`, `github: jaeinCha/robotics-algorithms/<area>/<name>`.
  In MDX: `<LiveDemo name="..." />` and `<CodeTabs python="..." cpp="..."
  region="core" />` (paths relative to `algorithms/`). The A* post
  (`src/content/posts/livelab/planning/astar.mdx`) is the reference example.
- **Drafts**: `draft: true` shows only in `npm run dev`. Drafts are still
  public in the repo; the site has no private content.

The build fails with a message naming the file and field when: a type, topic,
or series is undefined; a journal post lists other topics or a non-journal post
uses `journal`; `series`/`seriesPart` appear without each other; two posts claim
the same series part; `status`, `period`, `role`, or `report` is on a non-project; a report file is missing; a rating isn't a 0.5 step;
a book's `finished` is before `started`; a YAML key is malformed.

## Design rules

- **Reference**: the first version's layout and UI were inspired by taniarascia.com (MIT).
  Credit lives in `README.md` ("Design" section) and `CREDITS.md` only.
  **No credit line on the live site.** Don't copy her wording, images, logos,
  or other personal assets. Write copy fresh.
- Do not take design cues from ropiens.tistory.com or robotics-study.github.io;
  Jaein referenced them for content only.
- Current look: film camera, retro, 1-bit dithering. Dark by default
  (`data-theme`), light with the Light switch; black-and-white ink by default, blue
  (`data-ink="blue"`) with the Blue switch. Pictures are night scenes in dark mode and
  daylight in light mode. Demos, charts, and diagrams are blue in every mode. See
  "Visual redesign" in `docs/decisions.md`.
- Drawn pictures are dithered and never scaled (scaling breaks the dots). Real
  photos and book covers get the film look only, never dots.
- Fonts: Special Gothic Expanded One (headings), Special Gothic (body), Bitcount
  Single (date stamps), Martian Mono (code).
- Log design changes in `../redesign-source/figma-changes.md` until Figma is
  available again.
- Copy style: plain, sentence case, specific. Missing data shows as a greyed
  "link needed" hint in dev and is hidden in production. Check production
  output never leaks these hints.

## LiveLab rules

- Every algorithm exists three times: Python and C++ in `algorithms/`, and a
  TypeScript port in `src/livelab/` that drives the demo. All three must pass
  the same shared cases (`algorithms/<area>/<name>/cases/`), and they use the
  same tie-breaking (insertion order) so they behave identically.
- Write shared cases first, with expected answers computed independently of the
  implementation under test (for A*, a brute-force Dijkstra generated them).
- Case files use `%` for comment lines because `#` is the wall cell.
- Demos generate search events from the tested generator (`astarSteps`), so the
  animation always shows the tested code.
- Canvas drawing can't read CSS custom properties that use `light-dark()`;
  resolve colors through a hidden element's computed `color` (see
  `AStarDemo.astro`). Redraw on the `themechange` event.
- Jaein writes the explanations in posts; Claude builds code, tests, demos,
  and a post skeleton.

## Portfolio rules

- Thesis post: describe what was built, not how well the models performed.
- `robot-in-fire`: the NERS 590 term project only. Never add later work, and
  don't add the paper's PDF until Jaein decides (see `TODO.md`).
- `robot-studio-sprout`: the lab's repos are private. Keep it to public-level
  descriptions; the demo is a separate sketch, not the robot's code.
- Skill links in `skills.yaml` must be backed by the CV or a repo.

## Robot learning rules

- The browser demo must run exactly what was trained: same MuJoCo model
  (`learning/assets/cartpole.xml`, generated from `params.py`), same policy
  math. `npm run test:livelab` replays `learning/assets/golden_rollout.json`
  in the browser code; keep it passing.
- Physical parameters live only in `robot_learning/envs/params.py`. Every
  backend is tested against the analytic equations of motion.
- PyBullet gotchas: load URDFs with `URDF_USE_INERTIA_FROM_FILE` (otherwise it
  recomputes inertia from collision shapes); turn off default joint damping and
  velocity motors; external forces must be reapplied every step. Its remaining
  error versus the analytic model is first order in the timestep (its
  integrator), about 0.01 rad over 1 s.
- Report results across seeds. One seed suggested a one-way transfer gap;
  a second seed reversed it. Never state a conclusion from one seed.
- Results live in `results/<variant>/seed<n>/`; variants are the simulator
  plus `-pushes` for push-trained. The demo uses seed 0.
- Isaac Lab: Jaein's GPU is an RTX 3080, below full Isaac Sim requirements,
  so use Isaac Lab 3.0 with Newton (no Isaac Sim) on native Windows/Linux, not
  WSL. Claude can't run it; Jaein runs it and reports back.

## Gotchas

- **Astro 7 Markdown**: remark/rehype plugins need `@astrojs/markdown-remark`
  and `markdown.processor: unified({...})` in `astro.config.mjs`. The old
  `markdown.remarkPlugins` form errors.
- **Expressive Code** options must stay in `ec.config.mjs` (not inline in
  `astro.config.mjs`), or the `<Code>` component used by notebooks fails.
- **Pagefind** exists only after `npm run build`. The Posts page imports it at
  runtime through `new Function('p', 'return import(p)')` so Vite doesn't
  rewrite the path; plain `import()` silently breaks search.
- Pages index only content inside `data-pagefind-body`; UI chrome uses
  `data-pagefind-ignore`.
- **Notebooks**: `<Notebook src="path/under/src/content/posts.ipynb" />` in
  `.mdx` posts, injected via `components` in `src/pages/posts/[...slug].astro`.
  Outputs are rendered as saved, never re-executed.
- **Mermaid** blocks are converted by `src/plugins/remark-mermaid.mjs` before
  code highlighting and rendered client-side by `src/components/Mermaid.astro`.
- `package.json` overrides `lodash-es` to a patched version (mermaid pulls an
  old one). Keep `npm audit` at 0.
- Images/PDFs in `public/` are detected at build time by
  `src/lib/site-files.ts`; missing files are hidden.
- `@mujoco/mujoco` (official WASM bindings, about 11 MB) is imported
  dynamically by the cart-pole demo, so it only downloads on Start.
- `node --experimental-strip-types` (used by `test:livelab`) rejects
  TypeScript parameter properties and enums in files the tests import.
- `CodeTabs` and the demos read `algorithms/` and `learning/` at build time
  through `import.meta.glob`. If the submodule isn't checked out, `CodeTabs` fails the
  build with a message; the deploy workflow checks out submodules.
- Series banners say "Part N in <series>", not "Part N of M", because LiveLab
  series can have gaps while parts are written out of order.
- The Light and Blue switches are applied before paint by an inline script in `BaseLayout.astro`
  and emit a `themechange` event, which canvas demos and diagrams use to redraw.
