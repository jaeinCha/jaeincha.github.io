/**
 * Tag vocabulary for posts.
 *
 * Every post is validated against these lists at build time, so a typo such as
 * `topics: [contorl]` fails the build instead of creating a stray tag.
 * To add a topic, add one line to TOPICS. It appears in the Posts menu as soon
 * as at least one post uses it.
 */

/** Post type: exactly one per post. */
export const TYPES = {
  project: { label: 'Project', plural: 'Projects' },
  'study-note': { label: 'Study note', plural: 'Study notes' },
  'paper-review': { label: 'Paper review', plural: 'Paper reviews' },
} as const;

/** Where the material came from: exactly one per post. */
export const SOURCES = {
  course: { label: 'Course' },
  paper: { label: 'Paper' },
  book: { label: 'Book' },
  research: { label: 'Research' },
} as const;

/** Groups used to organize the Posts menu, in display order. */
export const TOPIC_GROUPS = {
  foundations: 'Foundations',
  core: 'Core robotics',
  beyond: 'Beyond',
} as const;

/** Topics: one or more per post. Menu order follows this object's order. */
export const TOPICS = {
  math: { label: 'Math', group: 'foundations' },
  statistics: { label: 'Statistics', group: 'foundations' },
  optimization: { label: 'Optimization', group: 'foundations' },

  manipulation: { label: 'Manipulation', group: 'core' },
  control: { label: 'Control', group: 'core' },
  estimation: { label: 'Estimation', group: 'core' },
  navigation: { label: 'Navigation', group: 'core' },
  'motion-planning': { label: 'Motion planning', group: 'core' },
  'task-planning': { label: 'Task planning', group: 'core' },
  perception: { label: 'Perception', group: 'core' },

  learning: { label: 'Learning', group: 'beyond' },
  hri: { label: 'HRI', group: 'beyond' },
  ethics: { label: 'Ethics', group: 'beyond' },
  embedded: { label: 'Embedded', group: 'beyond' },
  ros: { label: 'ROS', group: 'beyond' },
} as const satisfies Record<string, { label: string; group: keyof typeof TOPIC_GROUPS }>;

export type PostType = keyof typeof TYPES;
export type Source = keyof typeof SOURCES;
export type Topic = keyof typeof TOPICS;

const keysOf = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const TYPE_KEYS = keysOf(TYPES);
export const SOURCE_KEYS = keysOf(SOURCES);
export const TOPIC_KEYS = keysOf(TOPICS);
