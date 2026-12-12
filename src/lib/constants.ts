import type { MaterialCondition, MaterialStatus, ReservationStatus } from "./types";

export const CATEGORIES = [
  { id: "paper-card", label: "Paper and Card", short: "Paper & Card", blurb: "Sketch paper, mount board, card stock, tracing." },
  { id: "foam-boards", label: "Foam and Boards", short: "Foam & Boards", blurb: "Foam board, greyboard, corrugated cardboard." },
  { id: "wood", label: "Wood", short: "Wood", blurb: "Balsa, basswood, MDF and plywood offcuts, dowels." },
  { id: "plastic-acrylic", label: "Plastic and Acrylic", short: "Plastic & Acrylic", blurb: "Acrylic sheet, polystyrene, PET, rods and tubes." },
  { id: "fabric-textiles", label: "Fabric and Textiles", short: "Fabric & Textiles", blurb: "Cotton, felt, canvas, yarn and trims." },
  { id: "model-making", label: "Model-making Supplies", short: "Model-making", blurb: "Scale figures, trees, connectors, glue, pins." },
  { id: "other", label: "Other Materials", short: "Other", blurb: "Metal mesh, cork, rope, anything reusable." },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Other Materials";
}
export function categoryShort(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.short ?? "Other";
}

export const CONDITIONS: { id: MaterialCondition; label: string; hint: string }[] = [
  { id: "new", label: "New / unused", hint: "Still sealed or never cut." },
  { id: "like-new", label: "Like new", hint: "Opened, clean, full-size or nearly." },
  { id: "good", label: "Good", hint: "Offcuts or partly used, clean and usable." },
  { id: "fair", label: "Fair", hint: "Marks, dents or odd sizes — still useful." },
];
export const CONDITION_IDS = CONDITIONS.map((c) => c.id) as [MaterialCondition, ...MaterialCondition[]];
export function conditionLabel(id: string): string {
  return CONDITIONS.find((c) => c.id === id)?.label ?? id;
}

export const UNITS = ["sheets", "pieces", "boards", "metres", "rolls", "packs", "bags", "kg", "items"] as const;

export const MATERIAL_STATUS_LABEL: Record<MaterialStatus, string> = {
  pending_review: "Awaiting review",
  available: "Available",
  reserved: "Fully reserved",
  unavailable: "Unavailable",
  exchanged: "Passed on",
  archived: "Archived",
  rejected: "Rejected",
};

export const RESERVATION_STATUS_LABEL: Record<ReservationStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  ready_for_pickup: "Ready for Pickup",
  collected: "Collected",
  cancelled: "Cancelled",
  expired: "Expired",
};

export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ["pending", "confirmed", "ready_for_pickup"];
export const PUBLIC_MATERIAL_STATUSES: MaterialStatus[] = ["available", "reserved", "unavailable"];

export const YEARS_OF_STUDY = ["Foundation", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Postgraduate", "Staff"] as const;

export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
