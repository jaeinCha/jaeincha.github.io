# Roadmap

Status as of late November 2026. Jaein's own checklist is `TODO.md`; this file
is the technical view.

## Done

- **Phase 1**: Astro skeleton, content schema with validation, deploy workflow.
- **Phase 2**: sidebar layout, Posts page with filters and search, series,
  projects (cards/list), bookshelf, About, Resume & CV, Index, math, code
  blocks, mermaid, notebooks, giscus, RSS. All in the repo at commit
  "Add math, code blocks, notebooks, comments; projects cards and
  topics-only Index".

- **LiveLab** and **citations**: Implementation type, LiveLab hub and demo
  pages, `robotics-algorithms` repo with A* (Python, C++, TypeScript, shared
  cases, CI), A* sample post (draft until the submodule is set up),
  `references:` on posts.

- **Robot learning, part 1**: `robot-learning` repo (cart-pole in MuJoCo and
  PyBullet, PPO in NumPy, push training, 2 seeds per variant, transfer and
  robustness evaluation), in-browser MuJoCo demo, PPO post and project post
  (drafts until the submodule is set up).

## Next: Isaac Lab (part 2 of One Task, Three Simulators)

Waiting on Jaein to install Isaac Lab 3.0 on the RTX 3080 desktop. Plan in
`learning/isaaclab/README.md`. Also queued: more seeds, stronger push
robustness, domain randomization.

## Then: phase 3, the visual design pass

Not started. Before building, ask Jaein what they want changed; don't redesign
unprompted. Scope agreed so far: typography, spacing, colors, page layouts,
mobile navigation. Constraints already set: blue accent only, keep IBM Plex
Sans headings, layout stays inspired by taniarascia.com without copying her
assets or wording.

## LiveLab: what's next

The planned list is in `src/data/livelab.yaml` and `TODO.md`. Data structures
come first because later algorithms build on them (A* and Dijkstra on the
binary heap, RRT on the KD-tree). Ask Jaein which to do next.

## Unfinished for Jaein (placeholders in the code)

- Timeline years in `src/data/site.ts`.
- Google Scholar, ORCID, LinkedIn, Email links in `src/data/site.ts`.
- `src/data/affiliations.yaml`: years, URLs, and notes; check the guessed lab
  and department names (both labs assumed to be at Texas A&M); maybe add a
  `Work:` section (IBM, internships).
- Images: `public/images/profile.jpg`, `public/images/icon.png`.
- PDFs: `public/docs/resume.pdf`, `public/docs/cv.pdf`.
- Create the `robotics-algorithms` GitHub repo, push it, and add it as the
  `algorithms` submodule; then remove `draft: true` from the A* post.
- giscus: enable Discussions, install the giscus app, create a "Comments"
  category, paste `repoId` and `categoryId` into `GISCUS` in `site.ts`
  (steps in the README).
- Replace sample posts and books (all files named `sample-*`, plus the bio and
  `pf-localization-prediction.md` body). The sample books are drafts.
- Real bookshelf entries via `npm run add-book`.

## Not verified yet

- `npm run add-book` against the real Open Library (only tested with a mock and
  the offline fallback).
- giscus on the live site (only checked that it turns on when IDs are set).
- Notebook "View on GitHub" / "Open in Colab" links (work once pushed).
- Jaein once saw the About link missing from the sidebar on the Bookshelf page.
  It couldn't be reproduced at several widths. If it recurs, get the browser,
  URL, and a screenshot.
