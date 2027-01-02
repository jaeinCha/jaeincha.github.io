/**
 * Dithered pictures in public/images/dither/, named <key>-<size>-<ink>.png at
 * night, for dark mode, and <key>-<size>-<ink>-day.png in daylight, for light mode.
 * Sizes: card 372x248, wide 568x320, hero 1160x560. Inks: bw and blue.
 * They're drawn pixel for pixel and cropped to fit, never scaled, because
 * scaling breaks the dot pattern.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export const SIZES = { card: [372, 248], wide: [568, 320], hero: [1160, 560] } as const;
export type PictureSize = keyof typeof SIZES;

/** The four versions of every picture. CSS shows the one for the current theme and ink (data-pic). */
const VERSIONS = { 'dark-bw': 'bw', 'dark-blue': 'blue', 'light-bw': 'bw-day', 'light-blue': 'blue-day' } as const;

const file = (key: string, size: PictureSize, end: string) => `/images/dither/${key}-${size}-${end}.png`;
const has = (key: string, size: PictureSize) =>
  Object.values(VERSIONS).every((end) => existsSync(join(process.cwd(), 'public', file(key, size, end))));

/** Whether a picture exists in any size, for checking front matter. */
export const pictureExists = (key: string) => (Object.keys(SIZES) as PictureSize[]).some((s) => has(key, s));

/** The picture in the size asked for, or the nearest size that covers it. */
export function picture(key: string, size: PictureSize) {
  const order: PictureSize[] = size === 'card' ? ['card', 'wide', 'hero'] : size === 'wide' ? ['wide', 'hero'] : ['hero'];
  const found = order.find((s) => has(key, s));
  if (!found) return undefined;
  const [width, height] = SIZES[found];
  return { versions: Object.entries(VERSIONS).map(([pic, end]) => ({ pic, src: file(key, found, end) })), width, height };
}
