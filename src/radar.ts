export const RADAR_PRODUCTS = {
  gis: { label: '4GIS', filename: 'gis.png' },
  composite: { label: 'Composite', filename: 'composite.gif' }
} as const;

export type RadarProduct = keyof typeof RADAR_PRODUCTS;

export function productFromFilename(filename: string): RadarProduct | undefined {
  if (filename === RADAR_PRODUCTS.gis.filename) return 'gis';
  if (filename === RADAR_PRODUCTS.composite.filename) return 'composite';
}
