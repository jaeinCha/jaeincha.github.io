# To do

Jaein's running list for the site. Check items off as they're done
(`- [x]`). How-to steps for most items are in the README.

## Set up

- [ ] Create the `robotics-algorithms` GitHub repo and add it here as a
      submodule (README → LiveLab → "Setting up the algorithms submodule").
- [ ] Then publish the A* sample post: delete `draft: true` in
      `src/content/posts/livelab/planning/astar.mdx`.
- [ ] Turn on comments: Discussions, giscus app, "Comments" category, IDs in
      `src/data/site.ts` (README → Comments).
- [ ] Fill in Google Scholar, ORCID, LinkedIn, and Email links in
      `src/data/site.ts`.
- [ ] `src/data/affiliations.yaml`: years, links, and notes; check the lab and
      department names; decide whether to add a `Work:` section (IBM,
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
      page. If kept, fill in the years in `src/data/site.ts`.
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

## Posts to write

Topics I want to cover: math, statistics, manipulation, control, navigation,
motion planning, task planning, HRI, and ethics. Sources: classes, paper
reading, research projects, and books.

- [ ] Course notes: ROB 501 series (the series exists in `series.yaml`). Keep
      homework solutions out of public posts and repos.
- [ ] Paper reviews of papers I read.
- [ ] Research project: replace the placeholder text in
      `src/content/posts/pf-localization-prediction.md` (undergraduate thesis),
      and add its GitHub repo once it's public.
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
