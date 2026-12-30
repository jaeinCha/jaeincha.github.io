#!/usr/bin/env node
/**
 * Creates a bookshelf entry from an ISBN.
 *
 *   npm run add-book 9780262201629
 *   npm run add-book 9780262201629 -- --name probabilistic-robotics
 *
 * Looks the ISBN up on Open Library, saves the cover to
 * src/content/books/covers/, and writes src/content/books/<name>.md with the
 * details filled in. If the lookup fails, it still writes the file with empty
 * fields so you can fill them in by hand.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOOKS = join(ROOT, 'src/content/books');
const COVERS = join(BOOKS, 'covers');
// Overridable for testing only.
const OL = process.env.OPENLIBRARY_URL ?? 'https://openlibrary.org';
const COVERS_URL = process.env.OPENLIBRARY_COVERS_URL ?? 'https://covers.openlibrary.org';
const UA = { 'User-Agent': 'jaeincha.github.io add-book script' };

const args = process.argv.slice(2);
const nameFlag = args.indexOf('--name');
const name = nameFlag >= 0 ? args[nameFlag + 1] : undefined;
const isbn = (args.find((a, i) => !a.startsWith('--') && (nameFlag < 0 || i !== nameFlag + 1)) ?? '').replace(/[^0-9Xx]/g, '');

if (!isbn || ![10, 13].includes(isbn.length)) {
  console.error('Usage: npm run add-book <isbn> [-- --name file-name]\nThe ISBN should have 10 or 13 digits.');
  process.exit(1);
}

const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const yamlString = (s) => JSON.stringify(s);

async function getJson(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`${res.status} from ${url}`);
  return res.json();
}

async function lookUp() {
  const edition = await getJson(`${OL}/isbn/${isbn}.json`);
  const authors = [];
  const authorKeys = edition.authors?.map((a) => a.key) ?? [];
  if (!authorKeys.length && edition.works?.[0]?.key) {
    const work = await getJson(`${OL}${edition.works[0].key}.json`);
    authorKeys.push(...(work.authors?.map((a) => a.author?.key).filter(Boolean) ?? []));
  }
  for (const key of authorKeys) {
    try {
      authors.push((await getJson(`${OL}${key}.json`)).name);
    } catch {}
  }
  const year = Number((edition.publish_date ?? '').match(/\d{4}/)?.[0]) || undefined;
  return {
    title: edition.title,
    subtitle: edition.subtitle,
    authors,
    publisher: edition.publishers?.[0],
    year,
    pages: edition.number_of_pages,
    link: `${OL}/isbn/${isbn}`,
  };
}

async function downloadCover(file) {
  const res = await fetch(`${COVERS_URL}/b/isbn/${isbn}-L.jpg?default=false`, {
    headers: UA,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return false;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) return false; // a blank placeholder, not a real cover
  await mkdir(COVERS, { recursive: true });
  await writeFile(file, buf);
  return true;
}

let info = {};
let lookupOk = false;
try {
  info = await lookUp();
  lookupOk = Boolean(info.title);
} catch (e) {
  console.warn(`Couldn't look up ISBN ${isbn} on Open Library (${e.message}).`);
}

const slug = name ? slugify(name) : slugify(info.title ?? '') || `book-${isbn}`;
const mdPath = join(BOOKS, `${slug}.md`);
if (existsSync(mdPath)) {
  console.error(`src/content/books/${slug}.md already exists. Pick another name with: npm run add-book ${isbn} -- --name other-name`);
  process.exit(1);
}

const coverPath = join(COVERS, `${slug}.jpg`);
let hasCover = false;
try {
  hasCover = await downloadCover(coverPath);
} catch {}

const today = new Date().toISOString().slice(0, 10);
const lines = [
  '---',
  `title: ${yamlString(info.title ?? 'TODO: book title')}`,
  info.subtitle ? `subtitle: ${yamlString(info.subtitle)}` : '# subtitle: ""',
  `authors: [${(info.authors?.length ? info.authors : ['TODO: author']).map(yamlString).join(', ')}]`,
  info.publisher ? `publisher: ${yamlString(info.publisher)}` : '# publisher: ""',
  info.year ? `year: ${info.year}` : '# year: 2020',
  info.pages ? `pages: ${info.pages}` : '# pages: 300              # sets how thick the 3D book is',
  `isbn: "${isbn}"`,
  info.link ? `link: ${info.link}` : '# link: https://...',
  hasCover ? `cover: ./covers/${slug}.jpg` : `# cover: ./covers/${slug}.jpg   # add an image file here`,
  '',
  'status: reading           # reading | finished | want-to-read | paused',
  `started: ${today}`,
  '# finished: 2026-01-01',
  '# rating: 4.5             # 0 to 5 in steps of 0.5',
  '# recommended: true',
  'topics: [TODO]            # from src/data/taxonomy.yaml',
  '# series: rob501',
  '# summary: One or two sentences shown in the list view.',
  '---',
  '',
  'Your notes and review go here.',
  '',
];
await writeFile(mdPath, lines.join('\n'));

console.log(`Created src/content/books/${slug}.md`);
console.log(lookupOk ? '  Details filled in from Open Library.' : '  Lookup failed, so fill in the details by hand.');
console.log(hasCover ? `  Cover saved to src/content/books/covers/${slug}.jpg` : '  No cover found. Add an image to src/content/books/covers/ and set the cover line.');
console.log('  Next: set topics, status, dates, and rating, then run npm run dev to check it.');
