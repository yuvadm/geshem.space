import React, { useState, useEffect } from "react";

import { Map } from "./Map";
import { Slider } from "./Slider";
import { DateTime } from "./Datetime";

import { PLAYBACK_HOURS } from "../config";

interface GeshemProps {
  date?: string;
}

export function Geshem({ date }: GeshemProps) {
  const [images, setImages] = useState<string[]>([]);
  const [playback] = useState(
    date ||
    (typeof window !== 'undefined' ? new URL(window.location.toString()).searchParams.get("history") : null) ||
    undefined
  );
  // null follows the newest frame; otherwise keep the selected image as the list rolls.
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const latest = Math.max(0, images.length - 1);
  const slider = selectedImage === null ? latest : Math.max(0, images.indexOf(selectedImage));

  useEffect(() => {
    const fetchImages = async () => {
      try {
        const res = await fetch('/imgs/');
        if (!res.ok) throw new Error(`Radar index returned ${res.status}`);
        const data = await res.json() as { images: { path: string }[] };
        setImages(data.images.map(img => img.path));
      } catch (error) {
        console.error('Could not refresh radar frames:', error);
      }
    };

    const buildPlayback = async () => {
      const date = playback;
      const hours = Array.from(Array(PLAYBACK_HOURS).keys()).map(
        h => `${String(h).padStart(2, "0")}`
      );
      const minutes = Array.from(Array(6).keys()).map(
        m => `${String(m * 10).padStart(2, "0")}`
      );
      const paths = hours.reduce<string[]>(
        (acc, h) =>
          acc.concat(minutes.map(m => `imgs/${date}/${h}${m}/gis.png`)),
        []
      );
      setImages(paths);
    };

    let timer: number;
    if (playback) {
      buildPlayback();
    } else {
      fetchImages();
      timer = window.setInterval(fetchImages, 60 * 1000);
    }

    return () => {
      if (timer !== undefined) clearInterval(timer);
    };
  }, [playback]);

  return (
    <>
      <Map images={images} slider={slider} />
      <DateTime images={images} slider={slider} />
      <Slider
        slider={slider}
        max={latest}
        setSlider={index => setSelectedImage(index === latest ? null : images[index] ?? null)}
      />
    </>
  );
}