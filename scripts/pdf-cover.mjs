#!/usr/bin/env node
/**
 * Makes a book cover from the first page of the book's PDF.
 *
 *   npm run pdf-cover                  # every book with `pdf:` and no `cover:`
 *   npm run pdf-cover rob501-textbook  # one book (src/content/books/<name>.md)
 *
 * Reads the `pdf:` field (a URL, or a path inside public/ such as
 * /docs/book.pdf), renders page 1 to src/content/books/covers/<name>.jpg, and
 * adds `cover: ./covers/<name>.jpg` to the book's front matter. Run it once and
 * commit the image; the site build never touches the PDF.
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOOKS = join(ROOT, 'src/content/books');
const COVERS = join(BOOKS, 'covers');
const PDFJS = join(ROOT, 'node_modules/pdfjs-dist');
/** Cover width in pixels, about the size of an Open Library large cover. */
const WIDTH = 600;
const UA = { 'User-Agent': 'jaeincha.github.io pdf-cover script' };

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---/;

async function loadPdf(source) {
  if (/^https?:\/\//.test(source)) {
    const res = await fetch(source, { headers: UA, signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`${res.status} from ${source}`);
    return new Uint8Array(await res.arrayBuffer());
  }
  const file = join(ROOT, 'public', source);
  if (!existsSync(file)) throw new Error(`public${source} doesn't exist`);
  return new Uint8Array(await readFile(file));
}

async function renderFirstPage(data, outFile) {
  const task = getDocument({
    data,
    standardFontDataUrl: pathToFileURL(join(PDFJS, 'standard_fonts/')).href,
    cMapUrl: pathToFileURL(join(PDFJS, 'cmaps/')).href,
    wasmUrl: pathToFileURL(join(PDFJS, 'wasm/')).href,
    verbosity: 0,
  });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: WIDTH / base.width });
    const { canvas, context } = pdf.canvasFactory.create(Math.round(viewport.width), Math.round(viewport.height));
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    await mkdir(COVERS, { recursive: true });
    await writeFile(outFile, await canvas.encode('jpeg', 85));
  } finally {
    await task.destroy();
  }
}

/** Sets the cover line in the front matter, replacing a commented-out one if present. */
function withCover(text, line) {
  const m = text.match(FRONT_MATTER);
  const lines = m[1].split(/\r?\n/);
  const commented = lines.findIndex((l) => /^#\s*cover:/.test(l));
  if (commented >= 0) lines[commented] = line;
  else lines.push(line);
  return text.replace(m[1], lines.join('\n'));
}

const only = process.argv[2];
const files = only ? [`${only.replace(/\.md$/, '')}.md`] : (await readdir(BOOKS)).filter((f) => f.endsWith('.md'));

let made = 0;
let failed = 0;
for (const file of files) {
  const name = file.replace(/\.md$/, '');
  const path = join(BOOKS, file);
  if (!existsSync(path)) {
    console.error(`src/content/books/${file} doesn't exist.`);
    process.exit(1);
  }
  const text = await readFile(path, 'utf8');
  const m = text.match(FRONT_MATTER);
  const data = m ? parse(m[1]) ?? {} : {};
  if (!data.pdf) {
    if (only) console.log(`${file} has no pdf: field, so there's nothing to render.`);
    continue;
  }
  if (data.cover) {
    if (only) console.log(`${file} already has a cover (${data.cover}). Remove the cover: line to make a new one.`);
    continue;
  }
  const out = join(COVERS, `${name}.jpg`);
  try {
    console.log(`${file}: rendering page 1 of ${data.pdf}`);
    await renderFirstPage(await loadPdf(data.pdf), out);
    await writeFile(path, withCover(text, `cover: ./covers/${name}.jpg`));
    console.log(`  Saved src/content/books/covers/${name}.jpg and set cover: in ${file}`);
    made++;
  } catch (e) {
    console.error(`  Couldn't make a cover for ${file}: ${e.message}`);
    failed++;
  }
}

if (!only && made === 0 && failed === 0) console.log('No books with pdf: and no cover: found.');
if (failed) process.exit(1);
