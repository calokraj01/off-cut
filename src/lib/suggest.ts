import type { CategoryId } from "./constants";

/** Plain keyword rules. Always available, no AI involved. */
const RULES: { category: CategoryId; words: string[] }[] = [
  { category: "foam-boards", words: ["foam", "foamboard", "foamcore", "cardboard", "corrugated", "greyboard", "grayboard", "chipboard", "kapa", "depron"] },
  { category: "paper-card", words: ["paper", "card", "mount", "mountboard", "tracing", "sketch", "cartridge", "bristol", "gsm", "watercolour", "watercolor", "board"] },
  { category: "wood", words: ["wood", "balsa", "basswood", "lime", "plywood", "ply", "mdf", "timber", "dowel", "veneer", "pine", "oak", "birch"] },
  { category: "plastic-acrylic", words: ["acrylic", "perspex", "plexiglass", "plastic", "pet", "petg", "polystyrene", "styrene", "pvc", "polycarbonate", "abs", "hips", "pla", "filament"] },
  { category: "fabric-textiles", words: ["fabric", "textile", "cotton", "calico", "felt", "wool", "yarn", "linen", "canvas", "denim", "silk", "thread", "scraps", "lace", "trim"] },
  { category: "model-making", words: ["scale", "figures", "model", "trees", "glue", "pins", "sprue", "lichen", "flock", "kit", "magnet", "connector"] },
  { category: "other", words: ["cork", "metal", "wire", "mesh", "rope", "clay", "plaster", "resin", "rubber", "leather", "glass"] },
];

const STOP = new Set(["the", "and", "with", "for", "from", "some", "this", "that", "left", "over", "leftover", "sheets", "pieces", "mm", "cm", "used", "unused", "new"]);

export function suggestFromKeywords(name: string, description: string): { category: CategoryId | null; keywords: string[] } {
  const text = `${name} ${description}`.toLowerCase();
  const words: string[] = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  let best: { category: CategoryId; score: number } | null = null;
  for (const rule of RULES) {
    // Name words count double: "foam board" beats a passing mention of "paper".
    const score = rule.words.reduce(
      (s, w) => s + (name.toLowerCase().includes(w) ? 2 : 0) + (words.includes(w) ? 1 : 0),
      0,
    );
    if (score > 0 && (!best || score > best.score)) best = { category: rule.category, score };
  }
  const keywords = Array.from(
    new Set(
      (name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)),
    ),
  ).slice(0, 6);
  return { category: best?.category ?? null, keywords };
}
