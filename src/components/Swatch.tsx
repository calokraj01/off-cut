import { categoryShort } from "@/lib/constants";

/** Material texture used when a listing has no photograph. */
export function Swatch({ category, label = true }: { category: string; label?: boolean }) {
  return (
    <div className={`swatch swatch--${category}`} role="img" aria-label={`${categoryShort(category)} illustration (no photo)`}>
      {label && <span className="swatch__label">No photo yet</span>}
    </div>
  );
}

export function MaterialImage({ images, category, alt }: { images: string[]; category: string; alt: string }) {
  if (images.length > 0) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={images[0]} alt={alt} loading="lazy" />;
  }
  return <Swatch category={category} />;
}
