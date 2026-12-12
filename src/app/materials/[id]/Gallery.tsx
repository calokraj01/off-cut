"use client";

import { useState } from "react";
import { Swatch } from "@/components/Swatch";

export function Gallery({ images, category, name }: { images: string[]; category: string; name: string }) {
  const [i, setI] = useState(0);
  if (images.length === 0) {
    return (
      <div className="gallery__main">
        <Swatch category={category} />
      </div>
    );
  }
  return (
    <div className="gallery">
      <div className="gallery__main">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={images[i]} alt={`${name} — photo ${i + 1} of ${images.length}`} />
      </div>
      {images.length > 1 && (
        <div className="gallery__thumbs" role="group" aria-label="Photos">
          {images.map((src, idx) => (
            <button key={src} type="button" aria-pressed={idx === i} aria-label={`Show photo ${idx + 1}`} onClick={() => setI(idx)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
