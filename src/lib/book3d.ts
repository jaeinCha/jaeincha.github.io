/** The 3D book, as HTML. Shared by the home page (at build) and the Bookshelf page (in the browser). */
export interface Book3D {
  url: string;
  title: string;
  authors: string[];
  /** The cover picture, or null to print the title on a plain cover. */
  cover: string | null;
  /** Spine and back color, and the text color that reads on it. */
  color: string;
  ink: string;
  /** Cover width divided by height. */
  aspect: number;
  pages?: number;
  /** How strong the grain looks on the spine. */
  grain: number;
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Heights vary a little. A book always gets the same height. */
const vary = (s: string, steps: number) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % steps;

/** Thickness follows the page count, but stays wide enough for the title on the spine. */
const thickness = (pages = 0) => Math.max(28, pages * 0.09);

/** `width` sets the cover's width. Without it, heights vary as on a real shelf. */
export function bookHtml(b: Book3D, { width, scale = 1 }: { width?: number; scale?: number } = {}) {
  const height = width ? width / b.aspect : (252 + 8 * vary(b.title, 6)) * scale;
  const depth = thickness(b.pages) * (width ? 0.8 : scale);
  const short = b.title.length > 24 ? b.title.split(':')[0] : b.title;
  const front = b.cover
    ? `<i class="b3-front" style="background-image:url(${b.cover})"></i>`
    : `<i class="b3-front b3-plain"><b>${esc(b.title)}</b><em>${esc(b.authors[0])}</em></i>`;
  return (
    `<a class="b3" href="${b.url}" aria-label="${esc(`${b.title}, ${b.authors.join(', ')}`)}" data-title="${esc(b.title)}" data-authors="${esc(b.authors.join(', '))}" ` +
    `style="--w:${Math.round(height * b.aspect)}px;--t:${Math.round(height)}px;--d:${Math.round(depth)}px;--c:${b.color};--k:${b.ink};--g:${b.grain}">` +
    `<span class="b3-solid" aria-hidden="true"><i class="b3-back"></i><i class="b3-pages"></i><i class="b3-top"></i><i class="b3-spine"><span>${esc(short)}</span></i>${front}</span></a>`
  );
}
