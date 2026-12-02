import React, { useEffect, useRef, useState } from "react";
import mapboxgl from 'mapbox-gl';

import { MAPBOX_ACCESS_TOKEN, IMAGES_BASE_URL } from "../config";
import type { RadarProduct } from "../radar";

import "mapbox-gl/dist/mapbox-gl.css";

// IMS RadarSatellite viewer's RADAR_IMAGE_BOUNDS: IMSRadar and the default
// used by the "radar" (Composite) product. Mapbox takes [lng, lat] clockwise.
const COORDINATES: Record<RadarProduct, mapboxgl.ImageSourceSpecification["coordinates"]> = {
  gis: bounds(31.7662931774178858, 29.4468656950938161, 37.864813247553009, 34.5318966003582659),
  composite: bounds(31.9347389087, 29.4373462909, 37.8574239563, 34.5078463729)
};

function bounds(west: number, south: number, east: number, north: number): mapboxgl.ImageSourceSpecification["coordinates"] {
  return [[west, north], [east, north], [east, south], [west, south]];
}

interface MapProps {
  slider: number;
  images: string[];
  product: RadarProduct;
}

export function Map({ slider, images, product }: MapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const frameLayers = useRef(new Set<string>());
  const visibleFrame = useRef<string | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!mapContainer.current) return;

    const instance = new mapboxgl.Map({
      accessToken: MAPBOX_ACCESS_TOKEN,
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v9",
      center: [35, 31.9],
      zoom: 6.3,
      minZoom: 5,
      maxZoom: 10,
      hash: false,
    });
    map.current = instance;
    instance.once("style.load", () => setLoaded(true));
    return () => {
      instance.remove();
      map.current = null;
      frameLayers.current.clear();
      visibleFrame.current = undefined;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!loaded || !instance) return;

    // Keep at most 12 sources around the selected frame, even on a full archive day.
    const start = Math.max(0, Math.min(slider - 5, images.length - 12));
    const nearby = new Set(images.slice(start, start + 12));
    const active = images[slider];

    for (const img of frameLayers.current) {
      if (!nearby.has(img)) {
        instance.removeLayer(`layer-${img}`);
        instance.removeSource(`source-${img}`);
        frameLayers.current.delete(img);
      }
    }

    const previous = visibleFrame.current;
    if (previous && previous !== active && frameLayers.current.has(previous)) {
      instance.setPaintProperty(`layer-${previous}`, "raster-opacity", 0);
    }

    for (const img of nearby) {
      if (frameLayers.current.has(img)) continue;
      instance.addSource(`source-${img}`, {
        type: "image",
        url: `${IMAGES_BASE_URL}/${img}`,
        coordinates: COORDINATES[product]
      });
      instance.addLayer({
        id: `layer-${img}`,
        source: `source-${img}`,
        type: "raster",
        paint: {
          "raster-opacity": 0,
          "raster-opacity-transition": { duration: 0, delay: 0 },
          "raster-fade-duration": 0
        }
      });
      frameLayers.current.add(img);
    }

    if (active && active !== previous) {
      instance.setPaintProperty(`layer-${active}`, "raster-opacity", 0.85);
    }
    visibleFrame.current = active;
  }, [loaded, slider, images, product]);

  return <div ref={mapContainer} className="map-container h-screen w-screen" />;
}
