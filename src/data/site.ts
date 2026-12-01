/**
 * Site-wide settings: identity, bio, timeline, images, documents, and links.
 * Affiliations (labs, teams, schools) live in src/data/affiliations.yaml.
 *
 * Links left as '' are hidden on the live site. While running `npm run dev`
 * they show up greyed out, so you can see what still needs filling in.
 */

export const SITE = {
  title: 'Jaein Cha',
  description: 'Robotics study notes, paper reviews, and projects by Jaein Cha.',
  author: 'Jaein Cha',
  /** Short line under your name in the sidebar. */
  tagline: 'Robotics M.S. student at the University of Michigan.',
  /** Shown in place of missing images. */
  initials: 'JC',
  /** This site's source code. */
  repo: 'https://github.com/jaeinCha/jaeinCha.github.io',
};

/**
 * Images and documents, as paths inside the `public/` folder.
 * Until a file exists there, the site shows your initials (images) or
 * leaves the link out (documents).
 */
export const FILES = {
  /** Small square image next to your name in the sidebar, also the browser tab icon. PNG, at least 128x128. */
  icon: '/images/icon.png',
  /** Profile photo on the home page. Square works best, at least 400x400. */
  photo: '/images/profile.jpg',
  resume: '/docs/resume.pdf',
  cv: '/docs/cv.pdf',
};

export const PROFILE = {
  greeting: 'Jaein Cha',
  // Draft bio. Each string is one paragraph; edit freely.
  bio: [
    "I'm an M.S. Robotics student at the University of Michigan. Before that, I worked as a firmware engineer at IBM and studied Computer Engineering at Texas A&M University, with minors in mathematics and statistics.",
    'This site collects my study notes, paper reviews, projects, and the books I read along the way.',
  ],
};

/** Home-page timeline, oldest first. Fill in the years. */
export const TIMELINE: { when: string; what: string; href?: string }[] = [
  { when: '20XX–20XX', what: 'B.S. in Computer Engineering, Texas A&M University' },
  { when: '20XX–2026', what: 'Firmware engineer, IBM' },
  { when: '2026–', what: 'M.S. in Robotics, University of Michigan' },
];

export interface ExternalLink {
  label: string;
  url: string;
}

/** Icons at the bottom of the sidebar, in this order. */
export const SOCIAL: ExternalLink[] = [
  { label: 'GitHub', url: 'https://github.com/jaeinCha' },
  { label: 'Google Scholar', url: '' },
  { label: 'ORCID', url: '' }, // https://orcid.org/0000-0000-0000-0000
  { label: 'LinkedIn', url: '' },
  { label: 'Email', url: '' }, // use 'mailto:you@example.com'
];

/**
 * The robotics-algorithms repo, added to this repo as a git submodule in the
 * `dir` folder. Posts show code straight from it with <CodeTabs>.
 */
export const ALGORITHMS = {
  repo: 'jaeinCha/robotics-algorithms',
  branch: 'main',
  dir: 'algorithms',
};

/**
 * The robot-learning repo (PPO, simulators, trained policies), added as a git
 * submodule in the `dir` folder. The cart-pole demo loads its model and
 * policies from here.
 */
export const LEARNING = {
  repo: 'jaeinCha/robot-learning',
  branch: 'main',
  dir: 'learning',
};

/** Code repos that <CodeTabs repo="..."> can read from. */
export const CODE_REPOS = { algorithms: ALGORITHMS, learning: LEARNING } as const;

/**
 * Comments, powered by giscus (GitHub Discussions). Comments stay off until
 * repoId and categoryId are filled in. See "Comments" in the README for setup.
 */
export const GISCUS = {
  repo: 'jaeinCha/jaeinCha.github.io',
  repoId: '',
  category: 'Comments',
  categoryId: '',
};
