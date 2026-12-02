import React, { useEffect, useMemo, useState } from "react";

import { Map } from "./Map";
import { Slider } from "./Slider";
import { DateTime } from "./Datetime";
import { RadarControls } from "./RadarControls";
import { PLAYBACK_HOURS } from "../config";
import { RADAR_PRODUCTS, frameTimestamp, nearestFrameIndex, productFromFilename, type RadarProduct } from "../radar";

interface GeshemProps {
  date?: string;
}

export function Geshem({ date }: GeshemProps) {
  const [queryDate, setQueryDate] = useState<string | null>(null);
  const playback = date || queryDate;
  const [paths, setPaths] = useState<string[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [product, setProduct] = useState<RadarProduct>('gis');
  // Follow the active product by default, or keep a reference time across layer switches.
  const [selection, setSelection] = useState<{ follow: RadarProduct } | { timestamp: number } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQueryDate(params.get('history'));
    if (params.get('product') === 'composite') setProduct('composite');
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const extended = new URLSearchParams(window.location.search).get('hours') === '3';
    const endpoint = playback ? `/imgs/?date=${encodeURIComponent(playback)}` : extended ? '/imgs/?hours=3' : '/imgs/';
    const fetchImages = async () => {
      try {
        const res = await fetch(endpoint, { signal: controller.signal });
        if (!res.ok) throw new Error(`Radar index returned ${res.status}`);
        const data = await res.json() as { images: { path: string }[] };
        if (!controller.signal.aborted) {
          setPaths(data.images.map(img => img.path));
          setStatus('ready');
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus('error');
        console.error('Could not refresh radar frames:', error);
      }
    };

    fetchImages();
    const timer = playback ? undefined : window.setInterval(fetchImages, 60 * 1000);
    return () => {
      controller.abort();
      if (timer !== undefined) clearInterval(timer);
    };
  }, [playback]);

  const frames = useMemo(() => {
    const byProduct: Record<RadarProduct, string[]> = { gis: [], composite: [] };
    for (const path of paths) {
      const [, day, , filename] = path.split('/');
      const frameProduct = productFromFilename(filename);
      if (frameProduct && (!playback || day === playback)) byProduct[frameProduct].push(path);
    }
    byProduct.gis.sort();
    byProduct.composite.sort();

    if (playback && !byProduct.gis.length) {
      // Preserve playback for legacy 4GIS archives that aren't listed in the index.
      byProduct.gis = Array.from({ length: PLAYBACK_HOURS * 6 }, (_, index) => {
        const hour = String(Math.floor(index / 6)).padStart(2, '0');
        const minute = String(index % 6 * 10).padStart(2, '0');
        return `imgs/${playback}/${hour}${minute}/${RADAR_PRODUCTS.gis.filename}`;
      });
    }
    return byProduct;
  }, [paths, playback]);

  const images = frames[product];
  const latest = Math.max(0, images.length - 1);
  const referenceFrame = selection && 'follow' in selection ? frames[selection.follow].at(-1) : undefined;
  const targetTime = selection && 'timestamp' in selection ? selection.timestamp
    : referenceFrame ? frameTimestamp(referenceFrame) : undefined;
  const slider = targetTime === undefined ? latest : nearestFrameIndex(images, targetTime);

  return (
    <>
      <Map images={images} slider={slider} product={product} />
      <DateTime images={images} slider={slider} />
      <div className="absolute top-5 right-5 z-10 flex flex-col items-end gap-2 text-white">
        <RadarControls
          product={product}
          playback={playback}
          onProductChange={next => {
            if (next === product) return;
            if (images.length) setSelection(current => current ?? { follow: product });
            setProduct(next);
          }}
        />
        {!images.length && (
          <p role="status" className="rounded-md bg-zinc-900/90 px-3 py-2 text-sm">
            {status === 'loading' ? 'Loading radar frames…' : status === 'error'
              ? 'Could not load radar frames.' : `No ${RADAR_PRODUCTS[product].label} frames available.`}
          </p>
        )}
      </div>
      {images.length > 1 && (
        <Slider
          slider={slider}
          max={latest}
          setSlider={index => setSelection(index === latest ? null : { timestamp: frameTimestamp(images[index]) })}
        />
      )}
    </>
  );
}
