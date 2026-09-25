/**
 * Site-wide settings: identity, bio, timeline, and external links.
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
};

export const PROFILE = {
  greeting: "Hi, I'm Jaein.",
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

/** Shown as icons at the bottom of the sidebar. Supported labels have icons. */
export const SOCIAL: ExternalLink[] = [
  { label: 'GitHub', url: 'https://github.com/jaeinCha' },
  { label: 'Google Scholar', url: '' },
  { label: 'LinkedIn', url: '' },
  { label: 'Email', url: '' }, // use 'mailto:you@example.com'
];

export interface Lab extends ExternalLink {
  /** Your role or the project, shown under the lab name. */
  role: string;
}

/** Labs menu, top to bottom. Put your current lab first. */
export const LABS: Lab[] = [
  { label: "O'Kane Lab", role: 'Undergraduate thesis', url: '' },
  { label: 'Medina-Cetina Lab', role: 'DHS-sponsored research', url: '' },
];
