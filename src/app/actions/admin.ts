"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getRepo } from "@/lib/data";
import { actionUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { resetDemoDb } from "@/lib/data/demo/store";
import { isStaff, isSuperAdmin } from "@/lib/roles";
import type { Role } from "@/lib/types";
import { inventorySchema } from "@/lib/validation";
import type { FormState } from "./state";

/** Every admin action re-resolves the user and checks the role on the server. */
async function staff(superOnly = false) {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error } as const;
  if (superOnly ? !isSuperAdmin(auth.user.role) : !isStaff(auth.user.role)) {
    return { error: superOnly ? "Only super admins can do that." : "Only station staff can do that." } as const;
  }
  return { user: auth.user } as const;
}

export async function updateInventoryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const parsed = inventorySchema.safeParse({ quantity: formData.get("quantity"), storage_location: formData.get("storage_location") ?? undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const result = await getRepo().adminUpdateInventory(s.user, String(formData.get("id")), parsed.data);
  revalidatePath("/station", "layout");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function setSuspendedAction(formData: FormData): Promise<FormState> {
  const s = await staff(true);
  if ("error" in s) return { error: s.error };
  const result = await getRepo().adminSetSuspended(s.user, String(formData.get("id")), formData.get("suspended") === "true");
  revalidatePath("/station/users");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function setRoleAction(formData: FormData): Promise<FormState> {
  const s = await staff(true);
  if ("error" in s) return { error: s.error };
  const role = String(formData.get("role")) as Role;
  if (!["student", "station_admin", "super_admin"].includes(role)) return { error: "Unknown role." };
  const result = await getRepo().adminSetRole(s.user, String(formData.get("id")), role);
  revalidatePath("/station/users");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function saveLocationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const id = String(formData.get("id") ?? "") || undefined;
  if (!id && !isSuperAdmin(s.user.role)) return { error: "Only super admins can add new station locations." };
  const name = String(formData.get("name") ?? "").trim();
  const values = {
    name,
    description: String(formData.get("description") ?? "").trim().slice(0, 400),
    location_details: String(formData.get("location_details") ?? "").trim().slice(0, 200),
    opening_hours: String(formData.get("opening_hours") ?? "").trim().slice(0, 80) || null,
    is_active: formData.get("is_active") === "on",
  };
  if (name.length < 2 || name.length > 80) return { error: "Give the location a name (2–80 characters).", fieldErrors: { name: "Required." } };
  const result = await getRepo().saveLocation(s.user, { ...values, id });
  revalidatePath("/station/locations");
  revalidatePath("/explore");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function deleteLocationAction(formData: FormData): Promise<FormState> {
  const s = await staff(true);
  if ("error" in s) return { error: s.error };
  const result = await getRepo().deleteLocation(s.user, String(formData.get("id")));
  revalidatePath("/station/locations");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function updateSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const s = await staff(true);
  if ("error" in s) return { error: s.error };
  const window = Number.parseInt(String(formData.get("pickup_window_days") ?? "3"), 10);
  if (!Number.isInteger(window) || window < 1 || window > 14) return { error: "Pickup window must be 1–14 days.", fieldErrors: { pickup_window_days: "1–14 days." } };
  const domains = String(formData.get("allowed_email_domains") ?? "")
    .split(/[\s,]+/)
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
  if (domains.some((d) => !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d))) {
    return { error: "Email domains look like uni.ac.uk — no @ or spaces.", fieldErrors: { allowed_email_domains: "Check the format." } };
  }
  const result = await getRepo().updateSettings(s.user, {
    require_listing_approval: formData.get("require_listing_approval") === "on",
    pickup_window_days: window,
    allowed_email_domains: Array.from(new Set(domains)).slice(0, 10),
    station_notice: String(formData.get("station_notice") ?? "").trim().slice(0, 280) || null,
  });
  revalidatePath("/", "layout");
  return result.ok ? { ok: true, message: result.message } : { error: result.error };
}

export async function resetDemoAction(): Promise<void> {
  const s = await staff(true);
  if ("error" in s || !isDemoMode) redirect("/station");
  await resetDemoDb();
  revalidatePath("/", "layout");
  redirect("/sign-in?reset=1");
}
