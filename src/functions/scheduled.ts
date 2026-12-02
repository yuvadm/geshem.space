import { DateTime } from 'luxon';
import { RADAR_PRODUCTS } from '../radar';

interface Env {
  IMGS_BUCKET: R2Bucket;
}

interface RadarImage {
  file_name: string;
}

interface RadarResponse {
  data: {
    types: {
      IMSRadar?: RadarImage[];
      radar?: RadarImage[];
    };
  };
}

const IMS_BASE = 'https://ims.gov.il';
const IMS_PRODUCTS = [
  { feed: 'IMSRadar', product: 'gis', pattern: /^IMSRadar4GIS_(\d{12})_0\.png$/ },
  { feed: 'radar', product: 'composite', pattern: /^radarComposite_(\d{12})\.gif$/ }
] as const;

function imageContentType(buffer: ArrayBuffer): string | undefined {
  // IMS serves PNG bytes for some .gif URLs, even with an image/gif header.
  const bytes = new Uint8Array(buffer);
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) {
    return 'image/png';
  }
  const signature = String.fromCharCode(...bytes.subarray(0, 6));
  if (signature === 'GIF87a' || signature === 'GIF89a') return 'image/gif';
}

export async function handleSchedule(
  _controller: ScheduledController,
  env: Env,
  _ctx: ExecutionContext
): Promise<void> {
  if (!env.IMGS_BUCKET) throw new Error('R2 bucket not configured');
  const bucket = env.IMGS_BUCKET;
  const response = await fetch(`${IMS_BASE}/he/radar_satellite`);
  if (!response.ok) throw new Error(`IMS radar feed returned ${response.status}`);
  const { data: { types } }: RadarResponse = await response.json();

  const frames = new Map<string, URL>();
  for (const { feed, product, pattern } of IMS_PRODUCTS) {
    for (const { file_name } of types[feed] ?? []) {
      const url = new URL(file_name, IMS_BASE);
      if (url.origin !== IMS_BASE) continue;
      const match = url.pathname.split('/').pop()?.match(pattern);
      if (!match) continue;
      const time = DateTime.fromFormat(match[1], 'yyyyMMddHHmm', { zone: 'Asia/Jerusalem' });
      if (!time.isValid) continue;
      const key = `imgs/${time.toUTC().toFormat('yyyyMMdd/HHmm')}/${RADAR_PRODUCTS[product].filename}`;
      frames.set(key, url);
    }
  }
  if (!frames.size) return;

  // R2 lists keys in lexicographic order. Start just before the earliest feed key.
  const firstKey = [...frames.keys()].sort()[0];
  const startAfter = firstKey.slice(0, firstKey.lastIndexOf('/') + 1);
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: 'imgs/', ...(cursor ? { cursor } : { startAfter }) });
    for (const { key } of page.objects) frames.delete(key);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor && frames.size);

  let savedCount = 0;
  const failures: string[] = [];
  for (const [key, url] of frames) {
    try {
      const image = await fetch(url);
      if (!image.ok) throw new Error(`HTTP ${image.status}`);
      const bytes = await image.arrayBuffer();
      const contentType = imageContentType(bytes);
      if (!contentType || (key.endsWith('/gis.png') && contentType !== 'image/png')) {
        throw new Error('Unexpected image format');
      }
      await bucket.put(key, bytes, {
        httpMetadata: { contentType, cacheControl: 'public, max-age=31536000' }
      });
      savedCount++;
    } catch (error) {
      console.error(`Could not save ${url.href} to ${key}:`, error);
      failures.push(key);
    }
  }
  console.log(`Saved ${savedCount} new radar images`);
  if (failures.length) throw new Error(`Failed to save ${failures.length} radar images`);
}
