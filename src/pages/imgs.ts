import type { Runtime } from '@astrojs/cloudflare';
import type { APIRoute } from 'astro';
import { DateTime } from 'luxon';
import { IMAGES_BASE_URL } from '../config';
import { productFromFilename, type RadarProduct } from '../radar';

export const prerender = false;

export const GET: APIRoute = async ({ locals, url }) => {
  try {
    const archiveDate = url.searchParams.get('date');
    const liveHours = url.searchParams.get('hours') === '3' ? 3 : 1;
    if (archiveDate !== null && (!/^\d{8}$/.test(archiveDate) ||
      !DateTime.fromFormat(archiveDate, 'yyyyMMdd', { zone: 'utc' }).isValid)) {
      return Response.json({ error: 'Expected a UTC date in YYYYMMDD format' }, { status: 400 });
    }

    if (import.meta.env.DEV && import.meta.env.MODE === 'live-radar') {
      const upstreamUrl = new URL('https://geshem.space/imgs/');
      if (archiveDate) upstreamUrl.searchParams.set('date', archiveDate);
      else if (liveHours === 3) upstreamUrl.searchParams.set('hours', '3');
      const upstream = await fetch(upstreamUrl);
      if (!upstream.ok) {
        return Response.json({ images: [], error: 'Live radar index unavailable' }, { status: 502 });
      }

      // Send fresh headers: fetch already decoded the upstream response body.
      return Response.json(await upstream.json(), { headers: { 'Cache-Control': 'no-store' } });
    }

    const bucket = (locals as Partial<Runtime<Env>>).runtime?.env.IMGS_BUCKET;
    if (!bucket) return new Response('R2 bucket not configured', { status: 500 });

    const now = DateTime.utc();
    const start = now.minus({ hours: liveHours });
    const prefix = archiveDate ? `imgs/${archiveDate}/` : 'imgs/';
    const startAfter = archiveDate ? undefined : `imgs/${start.toFormat('yyyyMMdd/HHmm')}/`;
    const keys: Record<RadarProduct, string[]> = { gis: [], composite: [] };
    let cursor: string | undefined;
    do {
      const page = await bucket.list({ prefix, ...(cursor ? { cursor } : { startAfter }) });
      for (const { key } of page.objects) {
        const parts = key.match(/^imgs\/(\d{8})\/(\d{4})\/([^/]+)$/);
        if (!parts) continue;
        const [, date, time, filename] = parts;
        const product = productFromFilename(filename);
        if (!product) continue;
        const timestamp = DateTime.fromFormat(`${date}/${time}`, 'yyyyMMdd/HHmm', { zone: 'utc' });
        if (!timestamp.isValid || timestamp > now || (!archiveDate && timestamp < start)) continue;
        keys[product].push(key);
      }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);

    const images = (Object.keys(keys) as RadarProduct[]).flatMap(product => {
      const sorted = keys[product].sort();
      return sorted.map(path => {
        const [, date, time] = path.split('/');
        return { path, url: `${IMAGES_BASE_URL}/${path}`, date, time, product };
      });
    }).sort((a, b) => a.path.localeCompare(b.path));

    return Response.json({ images, count: images.length, timestamp: now.toISO() }, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60' }
    });
  } catch (error) {
    console.error('Error fetching images:', error);
    return Response.json({ error: 'Failed to fetch images' }, { status: 500 });
  }
};
