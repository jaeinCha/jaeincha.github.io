/**
 * The film look for real pictures: book covers, the profile photo, and
 * simulation stills. Deep cool shadows, warm muted highlights, a red glow round
 * bright edges, and grain. Runs at build time in src/pages/film/[image].jpg.ts,
 * so a new book cover gets it automatically.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join, parse } from 'node:path';
import sharp from 'sharp';

interface FilmImage {
  file: string;
  width: number;
  seed: number;
  grain: number;
  vignette: number;
  specks: number;
}

const root = process.cwd();
const COVERS = join(root, 'src/content/books/covers');

/** Every picture served from /film/<name>.jpg. */
export const FILM_IMAGES: Record<string, FilmImage> = {
  'sim-overview': { file: join(root, 'src/content/posts/projects/warehouse-overview.jpg'), width: 1160, seed: 4, grain: 0.05, vignette: 0.3, specks: 10 },
  'sim-pick': { file: join(root, 'src/content/posts/projects/warehouse-pick.jpg'), width: 1160, seed: 5, grain: 0.05, vignette: 0.3, specks: 10 },
  'sim-scanner': { file: join(root, 'src/content/posts/projects/warehouse-scanner.jpg'), width: 1160, seed: 6, grain: 0.05, vignette: 0.3, specks: 10 },
};
const photo = join(root, 'public/images/profile.jpg');
if (existsSync(photo)) FILM_IMAGES.profile = { file: photo, width: 744, seed: 2, grain: 0.055, vignette: 0.25, specks: 5 };
for (const f of existsSync(COVERS) ? readdirSync(COVERS) : []) {
  if (/\.(jpe?g|png|webp|avif)$/i.test(f)) FILM_IMAGES[`cover-${parse(f).name}`] = { file: join(COVERS, f), width: 400, seed: 3, grain: 0.045, vignette: 0.12, specks: 3 };
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** Gaussian blur of one channel, with the edges repeated. */
function blur(a: Float32Array, w: number, h: number, r: number) {
  const m = Math.max(1, Math.round(3 * r));
  const k = Array.from({ length: 2 * m + 1 }, (_, i) => Math.exp(-0.5 * ((i - m) / r) ** 2));
  const sum = k.reduce((s, x) => s + x, 0);
  const pass = (src: Float32Array, dx: number, dy: number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = 0;
        for (let i = -m; i <= m; i++) {
          const u = Math.min(w - 1, Math.max(0, x + i * dx));
          const t = Math.min(h - 1, Math.max(0, y + i * dy));
          v += k[i + m] * src[t * w + u];
        }
        out[y * w + x] = v / sum;
      }
    }
    return out;
  };
  return pass(pass(a, 1, 0), 0, 1);
}

/** Random numbers from a seed, so every build makes the same picture. */
function random(seed: number) {
  let s = seed * 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Blurred noise with a standard deviation of 1. */
function noise(rand: () => number, w: number, h: number, r: number) {
  const a = new Float32Array(w * h).map(() => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()));
  const b = blur(a, w, h, r);
  const sd = Math.sqrt(b.reduce((s, x) => s + x * x, 0) / b.length);
  return b.map((x) => x / sd);
}

const cache = new Map<string, Promise<{ data: Buffer; width: number; height: number }>>();

/** Pixels (RGB, 8 bit) of a picture with the film look. */
export function film(name: string) {
  let made = cache.get(name);
  if (!made) cache.set(name, (made = develop(FILM_IMAGES[name])));
  return made;
}

async function develop({ file, width, seed, grain, vignette, specks }: FilmImage) {
  const { data, info } = await sharp(file).rotate().resize({ width }).toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;
  const rand = random(seed);
  const out = Buffer.alloc(n * 3);

  const hot = new Float32Array(n);
  for (let i = 0; i < n; i++) hot[i] = clamp(((data[3 * i] + data[3 * i + 1] + data[3 * i + 2]) / 765 - 0.72) / 0.28);
  const glow = blur(hot, w, h, (7 * Math.max(w, h)) / 900);
  const fine = noise(rand, w, h, 0.62);
  const color = [0, 1, 2].map(() => noise(rand, w, h, 0.8));
  const GLOW = [0.16, 0.055, 0.015];
  const SHADOW = [-0.012, 0.014, 0.012];
  const LIGHT = [0.022, 0.006, -0.045];

  for (let i = 0; i < n; i++) {
    const px = GLOW.map((g, c) => {
      const v = (1 - (1 - data[3 * i + c] / 255) * (1 - glow[i] * g)) ** 1.12;
      return v * v * (3 - 2 * v) * 0.55 + v * 0.45; // contrast
    });
    const L = 0.3 * px[0] + 0.59 * px[1] + 0.11 * px[2];
    const x = (i % w) / w - 0.5;
    const y = Math.floor(i / w) / h - 0.5;
    const edge = 1 - vignette * ((x * x + y * y) / 0.5) ** 1.3;
    const amount = grain * (0.55 + 1.5 * Math.sqrt(clamp(L)) * (1 - 0.75 * L));
    for (let c = 0; c < 3; c++) {
      const toned = L + (px[c] - L) * 0.8 + (1 - L) ** 2 * SHADOW[c] + L ** 2 * LIGHT[c];
      out[3 * i + c] = 255 * clamp((0.03 + toned * 0.93) * edge + amount * (fine[i] * 0.85 + color[c][i] * 0.35));
    }
  }
  for (let s = 0; s < specks; s++) {
    const at = Math.floor(4 + rand() * (h - 12)) * w + Math.floor(4 + rand() * (w - 12));
    const length = 1 + Math.floor(rand() * 3);
    for (let i = 3 * at; i < 3 * (at + length); i++) out[i] = Math.min(255, out[i] + 89);
  }
  return { data: out, width: w, height: h };
}

/** Colors for a book's spine and back, taken from the left edge of its cover. */
export async function coverTone(name: string) {
  const { data, width, height } = await film(name);
  const sum = [0, 0, 0];
  let n = 0;
  for (let y = Math.floor(height * 0.1); y < height * 0.9; y++) {
    for (let x = 2; x < 16; x++, n++) for (let c = 0; c < 3; c++) sum[c] += data[3 * (y * width + x) + c];
  }
  const rgb = sum.map((v) => Math.round(v / n));
  return { color: `rgb(${rgb.join(' ')})`, light: 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2], aspect: width / height };
}
