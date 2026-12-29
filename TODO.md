# To do

Jaein's running list for the site. Check items off as they're done
(`- [x]`). How-to steps for most items are in the README.

## Set up

- [ ] Create the `robotics-algorithms` and `robot-learning` GitHub repos and
      add both here as submodules (README → LiveLab → "Setting up the
      submodules").
- [ ] Then publish the posts that use them by deleting `draft: true`:
      `livelab/planning/astar.mdx`, `livelab/learning/ppo.mdx`, and
      `projects/three-simulators/01-cartpole-mujoco-pybullet.mdx`.
- [ ] Turn on comments: Discussions, giscus app, "Comments" category, IDs in
      `src/data/site.ts` (README → Comments).
- [ ] Fill in Google Scholar, ORCID, LinkedIn, and Email links in
      `src/data/site.ts`.
- [ ] `src/data/affiliations.yaml`: links and remaining notes; decide whether to add a `Work:` section (IBM,
      internships).
- [ ] Add `public/docs/resume.pdf` and `public/docs/cv.pdf`.
- [ ] Check the live site after the next deploy: comments, search, notebook
      "View on GitHub" / "Open in Colab" links, and whether About still
      disappears from the sidebar on the Bookshelf page.

## Home page and profile

- [ ] **Photo and icon.** Thinking of adding my photo and an icon, for both the
      browser tab icon and the sidebar. Current setup:
      `public/images/icon.png` is used for both the tab and the sidebar, and
      `public/images/profile.jpg` is the photo on the home page. Until they're
      added, my initials show instead.
- [ ] **Timeline.** Debating whether to keep the Timeline section on the home
      page. The years are filled in from my CV.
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
- [ ] BFS and DFS
- [ ] Dijkstra's algorithm
- [x] A* search (sample: code, tests, demo, and post are built)
  - [ ] Rewrite the post's explanation in my own words
- [ ] RRT
- [ ] RRT*

Estimation
- [ ] Kalman filter
- [ ] Extended Kalman filter
- [ ] Particle filter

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
- [ ] Clear the Robot Studio post with the lab before publishing it.
- [ ] Robot in a fire: decide whether to put the term paper PDF on the page
      (`report:` in the post). It isn't in the repo yet.
- [ ] MOMO: add the final report PDF (`report:` in the post) once it's finished.
- [ ] Journal entries.
- [ ] Delete the sample posts (files named `sample-*`) once real posts exist.

## Bookshelf

- [ ] Add the books I'm reading and have read with `npm run add-book <isbn>`.
- [ ] Decide on the sample books (Probabilistic Robotics, Modern Robotics,
      Planning Algorithms, and a placeholder). They're drafts, so they don't
      appear on the live site. The A* post cites `sample-planning-algorithms`:
      if I delete or rename that file, update the post's `references`.
- [ ] Cite books in posts with `references:` (README → References).

## Next phases

- [ ] **Phase 3: visual design pass** (typography, spacing, colors, page
      layouts, mobile navigation). Keep: blue accent, IBM Plex Sans headings.

## Maybe later

- [ ] Compile the C++ implementations to WebAssembly so demos run the C++ code
      directly, instead of a TypeScript port.
- [ ] A "Literature review" type, if I write surveys that cover many papers.
