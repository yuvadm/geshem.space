export const RADAR_PRODUCTS = {
  gis: { label: '4GIS', filename: 'gis.png' },
  composite: { label: 'Composite', filename: 'composite.gif' }
} as const;

export type RadarProduct = keyof typeof RADAR_PRODUCTS;

export function productFromFilename(filename: string): RadarProduct | undefined {
  if (filename === RADAR_PRODUCTS.gis.filename) return 'gis';
  if (filename === RADAR_PRODUCTS.composite.filename) return 'composite';
}

export function frameTimestamp(path: string): number {
  const [, date, time] = path.split('/');
  return Date.parse(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T${time.slice(0, 2)}:${time.slice(2, 4)}:00Z`);
}

// Frames are chronological. If two are equally close, prefer the earlier frame.
export function nearestFrameIndex(paths: string[], timestamp: number): number {
  let nearest = 0;
  let bestDistance = Infinity;
  for (const [index, path] of paths.entries()) {
    const distance = Math.abs(frameTimestamp(path) - timestamp);
    if (distance === 0) return index;
    if (distance < bestDistance) {
      nearest = index;
      bestDistance = distance;
    }
  }
  return nearest;
}
