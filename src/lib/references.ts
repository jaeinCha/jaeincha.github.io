/** Turns a post's `references` into display-ready citations. */
import { getEntry } from 'astro:content';
import type { Post } from './posts';
import { bookUrl } from './books';

export interface Citation {
  id: string; // anchor id, e.g. "ref-1"
  authors: string[];
  title: string;
  /** Book review page on this site, when the source is a published book. */
  internal?: string;
  url?: string;
  venue?: string;
  year?: number;
  chapter?: string;
  pages?: string;
  note?: string;
  isBook: boolean;
}

export async function resolveReferences(post: Post): Promise<Citation[]> {
  const out: Citation[] = [];
  for (const [i, ref] of post.data.references.entries()) {
    const id = `ref-${i + 1}`;
    if ('book' in ref) {
      const book = await getEntry(ref.book);
      if (!book) throw new Error(`${post.id}: references book "${ref.book.id}", which isn't on the bookshelf.`);
      const d = book.data;
      const published = import.meta.env.DEV || !d.draft;
      out.push({
        id,
        authors: d.authors,
        title: d.subtitle ? `${d.title}: ${d.subtitle}` : d.title,
        internal: published ? bookUrl(book) : undefined,
        url: d.link,
        venue: d.publisher,
        year: d.year,
        chapter: ref.chapter,
        pages: ref.pages,
        note: ref.note,
        isBook: true,
      });
    } else {
      out.push({
        id,
        authors: ref.authors,
        title: ref.title,
        url: ref.url ?? (ref.doi ? `https://doi.org/${ref.doi}` : undefined),
        venue: ref.venue,
        year: ref.year,
        chapter: ref.chapter,
        pages: ref.pages,
        note: ref.note,
        isBook: false,
      });
    }
  }
  return out;
}

const surname = (name: string) => name.trim().split(/\s+/).pop()!;

/** "Hart et al., 1968" or "Lynch and Park, 2017". */
export function shortCitation(c: Citation): string {
  const a = c.authors;
  const who = a.length > 2 ? `${surname(a[0])} et al.` : a.map(surname).join(' and ');
  return c.year ? `${who}, ${c.year}` : who;
}

/** "Peter E. Hart, Nils J. Nilsson, and Bertram Raphael" */
export function authorList(authors: string[]): string {
  if (authors.length <= 2) return authors.join(' and ');
  return `${authors.slice(0, -1).join(', ')}, and ${authors.at(-1)}`;
}

/** Whether a post cites the given book. */
export const citesBook = (post: Post, bookId: string) =>
  post.data.references.some((r) => 'book' in r && r.book.id === bookId);
