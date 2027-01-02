/**
 * Site-wide settings: identity, bio, images, documents, and links.
 * Affiliations (labs, teams, schools) live in src/data/affiliations.yaml.
 *
 * Links left as '' are hidden on the live site. While running `npm run dev`
 * they show up greyed out, so you can see what still needs filling in.
 */

export const SITE = {
  title: 'Jaein Cha',
  description: 'Robotics study notes, paper reviews, and projects by Jaein Cha.',
  author: 'Jaein Cha',
  /** Shown next to your name at the bottom of every page. */
  location: 'Ann Arbor',
  /** This site's source code. */
  repo: 'https://github.com/jaeinCha/jaeinCha.github.io',
};

/**
 * Images and documents, as paths inside the `public/` folder.
 * Until a file exists there, the site leaves it out.
 */
export const FILES = {
  /** Browser tab icon. PNG, at least 128x128. Without it, the tab shows public/favicon.svg (the logo). */
  icon: '/images/icon.png',
  /** Profile photo on the About page, shown with the film look. Square, at least 744x744. */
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

export interface ExternalLink {
  label: string;
  url: string;
}

/** Icons at the bottom of every page, in this order. */
export const SOCIAL: ExternalLink[] = [
  { label: 'GitHub', url: 'https://github.com/jaeinCha' },
  { label: 'Google Scholar', url: 'https://scholar.google.com/citations?user=-JSIaOoAAAAJ&hl=en' },
  { label: 'ORCID', url: 'https://orcid.org/0009-0009-6044-6964' },
  { label: 'LinkedIn', url: 'https://www.linkedin.com/in/jaeincha' },
  { label: 'Email', url: 'mailto:jaeincha@umich.edu' },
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
