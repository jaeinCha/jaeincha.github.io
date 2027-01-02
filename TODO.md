# To do

Jaein's running list for the site, shared by every Claude Code session: read it at
the start, and update it when work is finished or added. Check items off as they're done
(`- [x]`). How-to steps for most items are in the README.

## Set up

- [x] Create the `robotics-algorithms` and `robot-learning` repos and submodules.
- [ ] Publish the posts that use them once they're complete, by deleting
      `draft: true`: `livelab/learning/ppo.mdx` and
      `projects/three-simulators/01-cartpole-mujoco-pybullet.mdx`.
- [ ] Turn on comments: Discussions, giscus app, "Comments" category, IDs in
      `src/data/site.ts` (README → Comments).
- [x] Fill in Google Scholar, ORCID, LinkedIn, and Email links in
      `src/data/site.ts`.
- [ ] `src/data/affiliations.yaml`: links and remaining notes; decide whether to add a `Work:` section (IBM,
      internships).
- [x] Add `public/docs/cv.pdf` (updated January 2027).
- [ ] Add `public/docs/resume.pdf`.
- [ ] Check the live site after the next deploy: comments, search, notebook
      "View on GitHub" / "Open in Colab" links, and whether About still
      disappears from the sidebar on the Bookshelf page.

## Home page and profile

- [x] **Photo and icon.** The photo is on the About page, and the logo is the menu
      and browser tab icon.
- [ ] **Timeline.** The redesign has no Timeline section on the home page. Confirm
      that's right (the old one is in git history, in `src/data/site.ts`).
- [ ] **Heading.** The home page heading is "Jaein Cha" for now, until I come
      up with a better idea.
- [ ] Rewrite the draft bio in `src/data/site.ts`.

## LiveLab: algorithms to implement

Each one gets Python and C++ code with tests in `robotics-algorithms`, a post
(`type: implementation`), and an interactive demo. The full list is in
`src/data/livelab.yaml`; mark an entry `live` when its demo is done.

Data structures
- [ ] Binary heap (priority queue). Once done, A*, Dijkstra, and BFS can use it
      instead of `heapq` / `std::priority_queue`.
- [ ] Occupancy grid
- [ ] Graph (adjacency list and matrix)
- [ ] KD-tree (for RRT nearest-neighbor lookups)

Planning
- [x] BFS and DFS
- [x] Dijkstra's algorithm
- [x] A* search (sample: code, tests, demo, and post are built)
  - [ ] Rewrite the post's explanation in my own words
- [ ] RRT
- [ ] RRT*

Estimation
- [ ] Kalman filter
- [ ] Extended Kalman filter
- [ ] Particle filter (the MCL note has a TypeScript version in
      `src/portfolio/range-mcl.ts`; Python and C++ are still to do)

Control
- [ ] PID control
- [ ] LQR

Robot learning
- [x] PPO from scratch (NumPy), cart-pole demo with MuJoCo in the browser
  - [ ] Rewrite the PPO post's explanation in my own words

## Simulation project: One Task, Three Simulators

Goal: practical experience training policies in physics simulators (Isaac Lab,
MuJoCo, PyBullet). Code: `robot-learning` repo.

- [x] Part 1: cart-pole swing-up in MuJoCo and PyBullet, sim-to-sim transfer,
      training with pushes (post drafted; rewrite in my own words)
- [ ] Run `nvidia-smi` to confirm the RTX 3080's GPU memory (10 or 12 GB).
- [ ] Part 2: Isaac Lab. Install Isaac Lab 3.0 (Newton, without Isaac Sim)
      on native Windows 11 or Linux, run a built-in example, then build the
      cart-pole task. Plan: `robot-learning/isaaclab/README.md`.
- [ ] More seeds (5 or more) per variant, run on the desktop, before drawing
      firm conclusions about transfer.
- [ ] Better robustness to pushes: train longer, or start with gentle pushes
      and make them stronger over training.
- [ ] Part 3: domain randomization (vary mass, length, friction) and its
      effect on transfer.
- [ ] Later: a bigger task in Isaac Lab (quadruped walking or arm reaching).

## Posts to write

Topics I want to cover: math, statistics and probability, manipulation,
control, navigation, motion planning, task planning, HRI, and ethics. Sources:
classes, paper reading, research projects, and books.

- [ ] Course notes: ROB 501 series (the series exists in `series.yaml`). Keep
      homework solutions out of public posts and repos.
- [ ] Paper reviews of papers I read.
- [x] Undergraduate thesis post, with a demo and the PDF.
  - [ ] Add its GitHub repo once it's public.
- [ ] Check the four portfolio posts and `src/data/skills.yaml`.
- [ ] Robot in a fire: decide whether to put the term paper PDF on the page
      (`report:` in the post). It isn't in the repo yet.
- [x] MOMO: final report PDF added.
- [x] Thesis: OAKTrust link added.
- [ ] Robot Studio: add more detail on Sprout's two personality approaches (one
      agent with a constitution, and the council of roles that propose and vote),
      and maybe a working simulation. The simulations are on my other laptop; wait
      until I have access to it. Keep to what the lab allows in public.
- [ ] Check the study notes on MCL and least squares, and put them in my own words.
- [ ] Journal entries.
- [ ] Replace or delete the remaining sample posts: `rob501/01-sample-proofs.md`,
      `rob501/02-sample-vector-spaces.md`, `sample-journal.md`,
      `sample-paper-review.md`, and `sample-draft.md`. All are drafts, so none is
      public. Only publish complete posts.

## Warehouse robot

- [ ] Check the post and rewrite it in my own words. Review the results table.
- [x] Engineer's console, depth camera, slipping suction, weighing, and recovery
      (January 2027).
- [x] Review the console before it goes live.
- [ ] Ideas: a C++ or ROS 2 version, a trained segmentation network, and wrong robot
      masses in the controller.

## Skills to add

- [ ] Isaac Sim and Isaac Lab: add to `src/data/skills.yaml` once I've used them in a
      project (see Part 2 under the simulation project). It's also on my CV.

## Bookshelf

- [ ] Add the books I'm reading and have read with `npm run add-book <isbn>`.
- [ ] *The Robotics Primer*: add the month I finished it. *Feedback Systems*: check
      the edition (2008 first edition listed; the second is from 2021).
- [ ] Decide on the remaining sample books (Probabilistic Robotics, Planning
      Algorithms, and a placeholder). They're drafts, so they don't appear on the live
      site. The planning posts cite `sample-planning-algorithms`: if I delete or
      rename that file, update their `references`.
- [ ] Cite books in posts with `references:` (README → References).

## Next phases

- [ ] **Phase 3: visual redesign** (film camera, retro, 1-bit dithering like
      Obra Dinn). Replaces the earlier plan to keep IBM Plex Sans headings.
      Design: https://www.figma.com/design/fiUhvWZqZG9W0Ago2GVpEz
      Blender scenes and scripts: `../redesign-source/` (outside this repo).
  - [x] First Figma draft: home (desktop and mobile), black-and-white and blue
        versions, intro storyboard, hero scenes, logo.
  - [x] Decided: spike logo, black and white by default with a blue toggle, hero
        opens Portfolio.
  - [x] First design of the inner pages: Portfolio, Posts, a post, LiveLab, a demo,
        Bookshelf, a book, About. Previews: `../redesign-source/previews/`.
  - [ ] Review the inner pages.
  - [x] Decided: hollow landing page logo with inner shading; film look (no dots)
        for real photos and book covers; film look by default for MuJoCo demos,
        with a "Dithered view" switch at the top left of the page.
  - [x] Decided: keep the current dot style, and the film grain at its current strength.
  - [x] Decided: line icons with dithered shading.
  - [ ] Index page is on hold: nothing in the new design links to `/keywords/` yet.
        Decide later where it belongs.
  - [ ] Reconsider the large warehouse card on the desktop Portfolio page later.
        Keeping it for now.
  - [ ] Review the moving books (`../redesign-source/bookshelf.html`) and the
        simulation page (`../redesign-source/simulation.html`).
  - [ ] Once the Figma education plan is approved, apply the changes listed in
        `../redesign-source/figma-changes.md`. Until then, `previews/` is current.
  - [ ] Tidy the Figma file: run `../redesign-source/figma-tidy.js` once the Figma
        plan allows more tool calls.
  - [x] Intro animation prototype: `../redesign-source/prototype.html`.
  - [x] Intro slowed to 5 s with a constant scene change, once per visit.
  - [ ] Reconsider a site-wide search later. For now, search stays on the Posts
        and Bookshelf pages.
  - [x] Build the interactive skill map.
  - [x] Light mode with daylight pictures, blue demos, and VS Code colors for code.
  - [ ] Update the demo color theme later. Orange is the extra color for now.
  - [x] Build the design in Astro.
  - [x] Skill map dots, book thickness from page count, and home page books ordered by
        start date (newest on the left).
  - [x] Review the built site and publish it.

## Maybe later

- [ ] Compile the C++ implementations to WebAssembly so demos run the C++ code
      directly, instead of a TypeScript port.
- [ ] A "Literature review" type, if I write surveys that cover many papers.
