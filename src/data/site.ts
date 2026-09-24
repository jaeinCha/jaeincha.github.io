/**
 * Site-wide settings: identity, bio, and external links.
 *
 * Links left as '' are hidden on the live site. While running `npm run dev`
 * they show up greyed out, so you can see what still needs filling in.
 */

export const SITE = {
  title: 'Jaein Cha',
  description: 'Robotics study notes, paper reviews, and projects by Jaein Cha.',
  author: 'Jaein Cha',
};

export const PROFILE = {
  name: 'Jaein Cha',
  role: 'M.S. Robotics student, University of Michigan',
  // Draft bio. Each string is one paragraph; edit freely.
  bio: [
    "I'm an M.S. Robotics student at the University of Michigan. Before that, I worked as a firmware engineer at IBM and studied Computer Engineering at Texas A&M University, with minors in mathematics and statistics.",
    'This site collects my study notes, paper reviews, and projects in robotics.',
  ],
};

export interface ExternalLink {
  label: string;
  url: string;
}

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

/** Labs dropdown, top to bottom. Put your current lab first. */
export const LABS: Lab[] = [
  { label: "O'Kane Lab", role: 'Undergraduate thesis', url: '' },
  { label: 'Medina-Cetina Lab', role: 'DHS-sponsored research', url: '' },
];
