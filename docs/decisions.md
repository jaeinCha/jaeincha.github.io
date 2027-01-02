# Decisions

Why the site is the way it is. Each entry records what was chosen, what was
rejected, and why. Keep this updated when decisions change.

## Stack

- **Astro over Jekyll/al-folio.** al-folio was the first suggestion, but Jaein
  wants full control of UI/UX and layout. Astro gives content schemas with
  build-time validation, full design freedom, and MDX for interactive demos.
  Jaein confirmed after checking that every al-folio feature (math, code
  blocks, dark mode, notebooks, giscus, RSS, search, publications) is
  reproducible.
- **GitHub Pages via GitHub Actions**, not branch deploys. Pages source must be
  set to "GitHub Actions"; otherwise GitHub runs Jekyll on the repo and fails
  on `.astro` files (this happened once).

## Tags and navigation

- **Everything is a tag; some are featured as menus.** Jaein's model: tags
  replace a tree-shaped menu. Types and a chosen set of topics are featured in
  the sidebar and filter buttons; other topics exist as tags without menu
  space (`more-topics`).
- **Four families originally, now three.** The first design had type, topic,
  source (course/paper/book/research), and series. **Source was removed**
  because it overlapped too much with type.
- **"Paper review", not "literature review".** A literature review usually
  means a survey synthesizing many papers; posts here cover one paper each.
  "Literature review" could become a separate type later if needed.
- **Journal is a type** (for personal/life posts), and also a standalone topic
  so every post has both a type and a topic. Journal posts show one tag, and
  Journal appears once in the filters (Type row). In the sidebar's topic list
  it stands alone, with no group heading.
- **Fixed vocabulary in YAML**, validated at build time, so typos can't create
  stray tags. YAML (not TS) because Jaein edits it regularly; paths are listed
  at the top of the README.
- **Posts page layout**: filter buttons (Type row, Topic row) **above** the
  search bar, as on the reference site; one active button per row; results
  grouped by year. Every sidebar link under Posts opens this same page with a
  filter preselected, so filters can be switched in place. URL updates on
  change.
- **Series** is its own sidebar menu. Projects can be series parts, so
  implementations sit in the same series as the notes they implement.
- **Index (`/keywords/`)**: topics only, grouped by first letter like a book's
  index, no Type/Topic/Series labels, showing every topic used by a post or
  book (featured or not). Types and series are left out because the sidebar
  already covers them.

## Visual redesign

Decided December 2026. This replaces the look described in the next section.

- **Film camera, retro, 1-bit dithering** (Obra Dinn style). Main references:
  teenage.engineering, rapponworks.com, minervahumanoids.com, and Anthropic's
  Opus 5.6 and Sonnet 5.6 page.
- **Dark and black and white by default, with Light and Blue switches** (light mode
  added January 2027). Pictures are night scenes in dark mode and daylight in light
  mode. Date stamps are black in both.
- **Demos, charts, and diagrams are blue in every mode**, with sky blue, orange, and
  sand where one color isn't enough. Code uses VS Code's Dark+ and Light+ colors.
- **On phones, the home shelf shows only spines** and scrolls sideways.
- **Drawn pictures are dithered; real photos and book covers get film color and
  grain only**, so they stay readable. MuJoCo views use the film look, with a
  "Dithered view" switch at the top left of the page.
- **Logo**: hollow nut with a spike and dithered shading, beside two circuit lines.
- **Intro**: 5 seconds, once per visit, can be skipped, and off with reduced motion.
- **Home**: hero (moving the mouse switches robots, clicking opens Portfolio),
  About, skill map, recent posts, bookshelf. No Timeline, Series, or Portfolio
  sections.
- **3D books**: thickness follows the page count (`pages`), with a minimum of 28 px.
  The home page shelf runs from the most recently started book (left) to the oldest.
- **Large warehouse card** on the desktop Portfolio page; equal cards on phones.
  To be reconsidered.
- **Footer**: name and icons only. Google Scholar and ORCID appear only there.
- **Search** stays within Posts and Bookshelf. **Index** has no link for now.
  Both are on the to-do list.

## Layout and look (first version)

- **Reference: taniarascia.com** (MIT). Adopted: left sidebar, home sections,
  quick-filter buttons above search, post TOC, theme toggle, project entries
  with Article/Demo/Source. Not adopted: her personal assets and wording.
  Credit in README and CREDITS.md; Jaein declined a footer credit on the live
  site.
- ropiens.tistory.com and robotics-study.github.io are **content** references
  only; no design cues from them (Jaein's explicit instruction).
- **Accent color picker removed**; blue only. IBM Plex Sans headings kept
  (Jaein likes them).
- **Home order**: Timeline, Recent posts, Series, Projects, Currently reading.
  "Timeline" chosen as the most accurate name for a dated sequence. "Recent
  posts", not "Latest" (avoid copying the reference's wording).
- **Home heading** is "Jaein Cha" for now, a placeholder until Jaein picks
  something better. "Hi, I'm Jaein" was rejected.
- **Profile photo** on the home page and a **site icon** next to the name in
  the sidebar (also the favicon). Both show initials until images are added.
- **About page** (replaces the original Labs dropdown): Resume & CV buttons
  plus affiliations (Research, Education) from `affiliations.yaml`, each with
  name, organization, role, years, note, and link.
- **Resume & CV**: one page, resume embedded on top and CV below, each with a
  download button. Home intro buttons and sidebar links jump to each section.
- **Sidebar bottom**: social icons (GitHub, Google Scholar, ORCID, LinkedIn,
  Email, RSS), then text links Resume, CV, Index, Source.
- **Portfolio page** (renamed from Projects, December 2026; one menu instead of
  two that overlap, and `/projects/` redirects): the original card grid is the default, with a toggle to
  the list layout; the choice is remembered per visitor.

## Bookshelf

- Separate collection from posts; entries are called **"Book review"**.
- Book reviews live on the Bookshelf only (not in the Posts list), but are in
  site-wide search.
- Ratings: stars in 0.5 steps, plus a color-coded score box (red at 0.0,
  yellow at 2.5, green at 5.0) in list view and on book pages.
- Flag is **"Recommended"** (renamed from "Essential").
- Statuses: Reading, Finished, Want to read, Paused. Want to read is public.
- Views: **Shelf** (covers facing out on drawn planks) and **List** (e-reader
  style). Group-by buttons above the shelf: All, Topic, Status, Year. Filters:
  status, topic, minimum rating, recommended only; sort by recently read,
  rating, title, author; search.
- Covers: `npm run add-book <isbn>` fetches metadata and cover from Open
  Library and writes the book file; if the lookup fails it writes a file with
  TODOs for manual entry. Build never depends on Open Library. Books without a
  cover get a generated one.
- Note length is unrestricted; Jaein keeps them short by choice.

## Privacy

- A static site cannot show content to only one viewer. Nothing on the site is
  private, and drafts are readable in the public repo. Truly private material
  should stay out of the repo (or the repo should be private, which needs
  GitHub Pro; free via the Student Developer Pack).

## Content features (phase 2)

- KaTeX math rendered at build time; Expressive Code for code blocks (copy
  button, titles, highlights, line numbers, diff markers, collapsible
  sections), following the theme; mermaid diagrams; Jupyter notebooks embedded
  with Download / View on GitHub / Open in Colab links; giscus comments (off
  until IDs are set); RSS; Pagefind search (full text).

## LiveLab (algorithms with demos)

Decided in November 2026, before phase 3.

- **Name**: "LiveLab" (Jaein's choice, "for now"). Sidebar entry after
  Projects; hub at `/livelab/`; standalone demos at `/livelab/<key>/`.
- **One series per area** (data structures, planning, estimation, control),
  keys `livelab-<area>`, added to `series.yaml` when an area's first post is
  written. The hub page lists everything, including planned items.
- **New type `implementation`**, so ~15 small entries don't bury real projects
  on the Portfolio page.
- **One code repo**, `jaeinCha/robotics-algorithms`, a folder per algorithm
  with `python/`, `cpp/`, `cases/`, its own CI (pytest; CMake/ctest with
  sanitizers). Linked to the site as a **git submodule** so posts show code
  straight from the repo and can't drift.
- **Demos are TypeScript ports** (instant load, smooth animation), kept honest
  by shared test cases that Python, C++, and TypeScript must all pass.
  Pyodide was rejected (about 10 MB, slow). C++ to WebAssembly is a possible
  later upgrade.
- **Demos are embedded in posts**, with a full-screen page and the hub.
- **Python/C++ tabs** that switch together across the page and remember the
  choice.
- **Jaein writes the explanations**; Claude builds infrastructure,
  implementations, tests, demos, and post skeletons. Keep homework solutions
  out of the public repo.
- (Until December 2026) The A* sample post is a draft until the submodule is set up, so the site
  deploys whether or not the algorithms repo exists yet.

- **Only complete posts are public** (Jaein's request, December 2026). Samples and
  unfinished posts stay `draft: true`.

- **The warehouse robot's code lives in this repo** (`src/manipulator/`), not a
  submodule: it's TypeScript, so the browser and the tests run the same code.
  three.js and MuJoCo only load when a visitor starts the simulation.
- **The robot demo is laid out like an engineer's console** (January 2027): 3D
  layers, a minute of plots on one time axis, joint torques, and an event log.
  It uses the site's ink, demo blue, and dot patterns, not a separate dashboard theme.
- **The post's results table is generated** by `npm run robot-trials`
  (20 random stacks per setup) into `src/data/robot-trials.json`.

## Citations

- Posts list sources in `references:`; books on the bookshelf are cited by
  file name and link to the book review page. Shown both as a short "Sources"
  line under the tags and as a full References list at the end (Jaein asked for
  "at the end, in footer or like below tags"; both were built).
- `chapter: 3` shows as "Chapter 3"; text such as "Section 2.2" shows as
  written.

## Portfolio and skill map

Decided December 2026.

- **Four projects**: undergraduate thesis, MOMO, Robot Studio (Sprout), and the
  robot-in-fire term project, each with a browser demo and its PDF when there's
  a finished one.
- **Thesis** describes what was built, not model performance (Jaein's request).
- **Robot in fire** covers the class term project only (Jaein's request).
  The paper's PDF and the repo aren't linked; whether to add the PDF is
  undecided (see `TODO.md`).
- **Skill map** links skills to where they were used, instead of rating them.
  Linked skills are marked with a dot, with a legend; the rest say nothing
  (Jaein's request).

## Simulation and robot learning

Decided late November 2026. Goal: show "practical experience training
policies in a physics simulator such as Isaac Sim, Isaac Lab, MuJoCo, or
PyBullet."

- **One task, three simulators**: cart-pole swing-up in PyBullet, MuJoCo, and
  Isaac Lab, with sim-to-sim transfer tests. Separate repo `robot-learning`
  (heavy dependencies), submodule `learning/`.
- **PPO from scratch in NumPy**, not PyTorch: PyTorch's download server isn't
  reachable from Claude's workspace, so PyTorch code couldn't be tested there.
  NumPy also makes the gradients explicit; they're checked by finite
  differences. Isaac Lab will use PyTorch.
- **In-browser MuJoCo demo built now** (official `@mujoco/mujoco` WASM
  bindings), with the policy run in TypeScript from exported JSON weights
  instead of ONNX Runtime (much smaller download for a tiny network).
- **Training with pushes** was added early: the first policies were brittle (a
  1 N push toppled them), which would have made the demo's push buttons
  pointless. Push-trained policies recover from 1 N pushes; the demo push is
  1 N.
- **Isaac Lab** on the RTX 3080: Isaac Lab 3.0 with Newton, without Isaac Sim
  (which wants 16 GB GPU memory and 32 GB RAM).
