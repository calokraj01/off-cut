import { readFile } from "node:fs/promises";
import path from "node:path";
import { isDemoMode } from "@/lib/config";
import { DEMO_UPLOAD_DIR } from "@/lib/data/demo/store";

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Serves photos uploaded in demo mode. In Supabase mode images come from Storage instead. */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  if (!isDemoMode) return new Response("Not found", { status: 404 });
  const { name } = await params;
  // Only names the demo repo generates: no slashes, dots-only-before-extension, known types.
  const m = /^[A-Za-z0-9-]{8,80}\.(jpe?g|png|webp)$/.exec(name);
  if (!m) return new Response("Not found", { status: 404 });
  try {
    const bytes = await readFile(path.join(DEMO_UPLOAD_DIR, path.basename(name)));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": TYPES[m[1].toLowerCase()],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
