"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getRepo } from "@/lib/data";
import { actionUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import type { Reservation } from "@/lib/types";
import { pickupCodeSchema, reserveSchema } from "@/lib/validation";
import type { FormState } from "./state";

function refresh(reservationId?: string, materialId?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/activity");
  revalidatePath("/explore");
  revalidatePath("/station", "layout");
  if (reservationId) revalidatePath(`/reservations/${reservationId}`);
  if (materialId) revalidatePath(`/materials/${materialId}`);
}

export async function reserveAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error };
  const parsed = reserveSchema.safeParse({
    material_id: formData.get("material_id"),
    quantity: formData.get("quantity"),
    note: formData.get("note") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const result = await getRepo().reserve(auth.user, parsed.data.material_id, parsed.data.quantity, parsed.data.note);
  if (!result.ok) return { error: result.error };
  refresh(result.data!.id, parsed.data.material_id);
  redirect(`/reservations/${result.data!.id}?reserved=1`);
}

type SimpleResult = { ok: boolean; message?: string; error?: string };

async function simple(formData: FormData, fn: (id: string, reason: string | null) => Promise<{ ok: boolean; message?: string; error?: string }>): Promise<SimpleResult> {
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Missing reservation." };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300) || null;
  const result = await fn(id, reason);
  refresh(id, String(formData.get("material_id") ?? "") || undefined);
  return result.ok ? { ok: true, message: result.message } : { ok: false, error: result.error };
}

export async function confirmReservationAction(formData: FormData): Promise<SimpleResult> {
  const auth = await actionUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  return simple(formData, (id) => getRepo().confirmReservation(auth.user, id));
}

export async function cancelReservationAction(formData: FormData): Promise<SimpleResult> {
  const auth = await actionUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  return simple(formData, (id, reason) => getRepo().cancelReservation(auth.user, id, reason));
}

export async function markReadyAction(formData: FormData): Promise<SimpleResult> {
  const auth = await actionUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  if (!isStaff(auth.user.role)) return { ok: false, error: "Only station staff can do that." };
  return simple(formData, (id) => getRepo().markReady(auth.user, id));
}

export async function completePickupAction(formData: FormData): Promise<SimpleResult> {
  const auth = await actionUser();
  if ("error" in auth) return { ok: false, error: auth.error };
  if (!isStaff(auth.user.role)) return { ok: false, error: "Only station staff can do that." };
  return simple(formData, (id) => getRepo().completePickup(auth.user, id));
}

export type LookupState = { error?: string; reservation?: Reservation; message?: string };

export async function lookupPickupAction(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const auth = await actionUser();
  if ("error" in auth) return { error: auth.error };
  if (!isStaff(auth.user.role)) return { error: "Only station staff can verify pickups." };
  const token = String(formData.get("token") ?? "").trim();
  if (token) {
    if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return { error: "That QR code isn’t an OFF-CUT pickup pass." };
    const r = await getRepo().lookupPickup(auth.user, { token });
    return r.ok ? { reservation: r.data } : { error: r.error };
  }
  const parsed = pickupCodeSchema.safeParse(String(formData.get("code") ?? ""));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const r = await getRepo().lookupPickup(auth.user, { code: parsed.data });
  return r.ok ? { reservation: r.data } : { error: r.error };
}

export async function markNotificationsReadAction(formData: FormData): Promise<void> {
  const auth = await actionUser();
  if ("error" in auth) return;
  const ids = formData.getAll("id").map(String).filter(Boolean);
  await getRepo().markNotificationsRead(auth.user, ids.length ? ids : "all");
  revalidatePath("/", "layout");
}
