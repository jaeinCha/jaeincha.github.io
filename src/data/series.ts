/**
 * Series registry. A post joins a series with `series: <key>` and `seriesPart: <n>`.
 *
 * Every series here appears in the Series menu, even before its first post,
 * so only add one when you mean to write it.
 */
export interface SeriesInfo {
  title: string;
  description: string;
  /** Optional companion repo, as "owner/repo". */
  repo?: string;
  status: 'active' | 'complete' | 'planned';
}

export const SERIES = {
  rob501: {
    title: 'ROB 501: Math for Robotics',
    description: 'Notes from ROB 501 at the University of Michigan, Fall 2026.',
    status: 'active',
  },
} as const satisfies Record<string, SeriesInfo>;

export type SeriesKey = keyof typeof SERIES;
export const SERIES_KEYS = Object.keys(SERIES) as [SeriesKey, ...SeriesKey[]];
