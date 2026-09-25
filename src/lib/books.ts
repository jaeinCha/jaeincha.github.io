import { getCollection, type CollectionEntry } from 'astro:content';

export type Book = CollectionEntry<'books'>;

export const STATUS_LABEL = {
  reading: 'Reading',
  finished: 'Finished',
  'want-to-read': 'Want to read',
  paused: 'Paused',
} as const;

export const STATUS_ORDER = ['reading', 'finished', 'paused', 'want-to-read'] as const;

let cache: Promise<Book[]> | undefined;

export function getBooks(): Promise<Book[]> {
  cache ??= getCollection('books', ({ data }) => import.meta.env.DEV || !data.draft);
  return cache;
}

export const bookUrl = (book: Book | string) => `/bookshelf/${typeof book === 'string' ? book : book.id}/`;

/** Red at 0, yellow at 2.5, green at 5. */
export const ratingColor = (r: number) => `hsl(${Math.round(r * 24)} 70% 42%)`;
