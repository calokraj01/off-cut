"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import { actionUser } from "@/lib/auth";
import { aiSuggest } from "@/lib/ai";
import { isAiEnabled } from "@/lib/config";
import { keepExistingImages, readImageUploads } from "@/lib/images";
import { isStaff } from "@/lib/roles";
import { suggestFromKeywords } from "@/lib/suggest";
import { fieldErrors, formToObject, materialSchema } from "@/lib/validation";
import type { MaterialStatus } from "@/lib/types";
import type { FormState } from "./state";

const FIELDS = ["name", "category", "description", "quantity", "unit", "dimensions", "condition", "pickup_location_id", "available_until", "notes", "keywords"];

export async function saveMaterialAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error };
  const repo = getRepo();
  const raw = formToObject(formData, FIELDS);
  const parsed = materialSchema.safeParse(raw);
  if (!parsed.success) return { error: "Some details need attention.", fieldErrors: fieldErrors(parsed.error), values: raw };

  const id = typeof formData.get("id") === "string" ? String(formData.get("id")) : "";
  if (!id && parsed.data.quantity < 1) return { error: "Quantity must be at least 1.", fieldErrors: { quantity: "Must be at least 1." }, values: raw };
  let current: string[] = [];
  if (id) {
    const existing = await repo.getMaterial(auth.user, id);
    if (!existing || (existing.owner_id !== auth.user.id && !isStaff(auth.user.role))) return { error: "You can only edit your own listings." };
    current = existing.images;
  }
  const kept = keepExistingImages(formData.getAll("keep_image").map(String), current);
  const files = formData.getAll("images").filter((f): f is File => f instanceof File);
  const read = await readImageUploads(files, kept.length);
  if ("error" in read) return { error: read.error, fieldErrors: { images: read.error }, values: raw };

  let uploaded: string[];
  try {
    uploaded = await Promise.all(read.uploads.map((u) => repo.uploadImage(auth.user, u)));
  } catch (e) {
    console.error(e);
    return { error: "We couldn’t upload your photos. Try again or publish without them.", values: raw };
  }
  const images = [...kept, ...uploaded];

  const result = id ? await repo.updateMaterial(auth.user, id, parsed.data, images) : await repo.createMaterial(auth.user, parsed.data, images);
  if (!result.ok) return { error: result.error, values: raw };
  const materialId = id || (result.data as { id: string }).id;
  revalidatePath("/explore");
  revalidatePath("/activity");
  revalidatePath(`/materials/${materialId}`);
  redirect(`/materials/${materialId}?${id ? "updated" : "listed"}=1`);
}

export async function setMaterialStatusAction(formData: FormData): Promise<FormState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error };
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as MaterialStatus;
  const allowed: MaterialStatus[] = ["available", "unavailable", "archived", "rejected", "pending_review"];
  if (!allowed.includes(status)) return { error: "Unknown status." };
  const result = await getRepo().setMaterialStatus(auth.user, id, status);
  revalidatePath(`/materials/${id}`);
  revalidatePath("/activity");
  revalidatePath("/station", "layout");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function deleteMaterialAction(formData: FormData): Promise<FormState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error };
  const id = String(formData.get("id") ?? "");
  const result = await getRepo().deleteMaterial(auth.user, id);
  if (!result.ok) return { error: result.error };
  revalidatePath("/activity");
  revalidatePath("/explore");
  redirect(`/activity?tab=listings&${result.data?.archived ? "archived" : "deleted"}=1`);
}

export type Suggestion = {
  source: "keywords" | "ai";
  category: string | null;
  keywords: string[];
  description?: string;
  error?: string;
};

/** Suggestions are returned to the form only. Nothing is saved until the student publishes. */
export async function suggestAction(input: { name: string; description: string; useAi: boolean }): Promise<Suggestion> {
  const auth = await actionUser();
  if ("error" in auth) return { source: "keywords", category: null, keywords: [], error: auth.error };
  const name = String(input.name ?? "").slice(0, 120);
  const description = String(input.description ?? "").slice(0, 1500);
  if (input.useAi && isAiEnabled) {
    if (name.trim().length < 3 || description.trim().length < 10) {
      return { source: "ai", category: null, keywords: [], error: "Add a name and a short description first." };
    }
    try {
      const ai = await aiSuggest(name, description);
      if (ai) return { source: "ai", ...ai };
      return { source: "ai", category: null, keywords: [], error: "The assistant couldn’t make a suggestion for this one." };
    } catch (e) {
      console.error("[ai]", e);
      return { source: "ai", category: null, keywords: [], error: "The assistant is unavailable right now. You can fill this in yourself." };
    }
  }
  return { source: "keywords", ...suggestFromKeywords(name, description) };
}
