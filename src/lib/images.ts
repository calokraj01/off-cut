import "server-only";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGES, MAX_IMAGE_BYTES } from "./constants";
import type { ImageUpload } from "./data/repo";

/** Checks the file's real bytes, not just its declared type. */
function sniff(bytes: Uint8Array): { type: (typeof ALLOWED_IMAGE_TYPES)[number]; ext: string } | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)) return { type: "image/png", ext: "png" };
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return { type: "image/webp", ext: "webp" };
  }
  return null;
}

export async function readImageUploads(files: File[], existingCount: number): Promise<{ uploads: ImageUpload[] } | { error: string }> {
  const real = files.filter((f) => f && typeof f === "object" && f.size > 0);
  if (existingCount + real.length > MAX_IMAGES) return { error: `Add up to ${MAX_IMAGES} photos.` };
  const uploads: ImageUpload[] = [];
  for (const file of real) {
    if (file.size > MAX_IMAGE_BYTES) return { error: `“${file.name}” is larger than 5 MB.` };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = sniff(bytes);
    if (!kind) return { error: `“${file.name}” isn’t a JPEG, PNG or WebP image.` };
    uploads.push({ bytes, contentType: kind.type, ext: kind.ext });
  }
  return { uploads };
}

/** Keeps only images that were already attached to this listing (never arbitrary URLs from the client). */
export function keepExistingImages(requested: string[], current: string[]): string[] {
  return requested.filter((u) => current.includes(u)).slice(0, MAX_IMAGES);
}
