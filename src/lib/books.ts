import { getCollection, type CollectionEntry } from 'astro:content';
import type { Book3D } from './book3d';
import { FILM_IMAGES, coverTone } from './film';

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

/** Address of a book's cover with the film look, or null without a cover. */
export function filmCover(book: Book) {
  const src = book.data.cover?.src;
  if (!src) return null;
  // Astro keeps the file's name in the address, in dev and in builds.
  const name = `cover-${decodeURIComponent(src.split('/').pop()!.split(/[.?]/)[0])}`;
  if (!FILM_IMAGES[name]) throw new Error(`Book "${book.id}": put its cover in src/content/books/covers/, without extra dots in the file name.`);
  return { name, url: `/film/${name}.jpg` };
}

/** What the 3D book needs to know about a book. */
export async function book3d(book: Book): Promise<Book3D> {
  const film = filmCover(book);
  const tone = film && (await coverTone(film.name));
  return {
    url: bookUrl(book),
    title: book.data.title,
    authors: book.data.authors,
    cover: film?.url ?? null,
    color: tone?.color ?? '#EDEAE0',
    ink: !tone || tone.light > 135 ? '#111' : '#F5F5F2',
    pages: book.data.pages,
    aspect: tone?.aspect ?? 0.67,
    grain: tone && tone.light < 40 ? 0.4 : 0.8,
  };
}
