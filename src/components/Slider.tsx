import React, { useState } from "react";

interface SliderProps {
  slider: number;
  max: number;
  setSlider: (index: number) => void;
}

export function Slider({ slider, max, setSlider }: SliderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const percentage = max > 0 ? (slider / max) * 100 : 0;

  function updateSlider(event: React.PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (width === 0) return;
    const position = Math.max(0, Math.min(1, (event.clientX - left) / width));
    setSlider(Math.round(position * max));
  }

  return (
    <div id="slider" className="py-2.5 fixed bottom-[8vh] w-[30vw] ml-[35vw] max-[812px]:w-[80vw] max-[812px]:ml-[8vw] max-[812px]:z-10">
      <div
        className="relative h-5 bg-blue-500 rounded-full cursor-pointer touch-none"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0 || max === 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setIsDragging(true);
          updateSlider(event);
        }}
        onPointerMove={event => {
          if (event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId)) {
            updateSlider(event);
          }
        }}
        onLostPointerCapture={() => setIsDragging(false)}
      >
        <div
          className={`absolute -top-2.5 w-10 h-10 bg-white rounded-full shadow-md z-[1] ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ left: `calc(${percentage}% - 20px)` }}
        />
      </div>
    </div>
  );
}
