/** Pictures with the film look, made at build time. See src/lib/film.ts. */
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { FILM_IMAGES, film } from '../../lib/film';

export const getStaticPaths = () => Object.keys(FILM_IMAGES).map((image) => ({ params: { image } }));

export const GET: APIRoute = async ({ params }) => {
  const { data, width, height } = await film(params.image!);
  const jpg = await sharp(data, { raw: { width, height, channels: 3 } }).jpeg({ quality: 88 }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
