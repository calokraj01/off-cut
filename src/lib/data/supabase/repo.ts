import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVE_RESERVATION_STATUSES, PUBLIC_MATERIAL_STATUSES } from "../../constants";
import { SITE_URL, isEmailDomainAllowed } from "../../config";
import type {
  ActionResult,
  ActivityLog,
  AdminStats,
  Material,
  MaterialFilters,
  MaterialStatus,
  Notification,
  PickupLocation,
  PickupPass,
  PlatformSettings,
  Profile,
  PublicProfile,
  ReportData,
  Reservation,
  ReservationStatus,
  Role,
  UserSummary,
} from "../../types";
import type { MaterialInput } from "../../validation";
import type { AdminMaterialFilters, ImageUpload, LocationInput, Repo, SignUpInput, Viewer } from "../repo";
import { createSupabaseServerClient } from "./server";

type DbError = { code?: string; message: string } | null;

const RESERVATION_COLUMNS =
  "id, material_id, requester_id, owner_id, quantity, status, note, reserved_at, confirmed_at, ready_at, pickup_deadline, collected_at, cancelled_at, cancel_reason";
const RESERVATION_SELECT = `${RESERVATION_COLUMNS}, material:materials(id, name, category, unit, images, dimensions, status, storage_location, is_sample, pickup_location:pickup_locations(*))`;
const MATERIAL_SELECT = "*, pickup_location:pickup_locations(*)";

/** Turns database errors into messages a student can act on, without leaking internals. */
function friendly(error: DbError, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  if (error.code === "P0001") return error.message;
  if (error.code === "23505") return "That already exists — you may already have an active reservation for this.";
  if (error.code === "23503") return "This record is still in use, so it can’t be removed.";
  if (error.code === "23514") return "Some values are outside the allowed limits.";
  if (error.code === "42501") return "You don’t have permission to do that.";
  console.error("[supabase]", error);
  return fallback;
}

function fail(error: DbError, fallback?: string) {
  return { ok: false as const, error: friendly(error, fallback) };
}

function sanitizeTokens(q: string): string[] {
  return q
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((t) => t.length > 0)
    .slice(0, 6);
}

type Row = Record<string, unknown>;
// supabase-js filter builders are deeply generic; we share filter logic across queries with a loose type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Builder = any;

export class SupabaseRepo implements Repo {
  readonly mode = "supabase" as const;

  private async db(): Promise<SupabaseClient> {
    return createSupabaseServerClient();
  }

  private async publicProfiles(db: SupabaseClient, ids: string[]): Promise<Map<string, PublicProfile>> {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    if (unique.length === 0) return new Map();
    const { data } = await db.from("public_profiles").select("id, display_name, department").in("id", unique);
    return new Map((data ?? []).map((p: PublicProfile) => [p.id, p]));
  }

  private async withOwners(db: SupabaseClient, rows: Row[]): Promise<Material[]> {
    const owners = await this.publicProfiles(db, rows.map((r) => r.owner_id as string));
    return rows.map((r) => ({ ...(r as unknown as Material), owner: owners.get(r.owner_id as string) ?? null }));
  }

  private async withParties(db: SupabaseClient, rows: Row[]): Promise<Reservation[]> {
    const people = await this.publicProfiles(db, rows.flatMap((r) => [r.owner_id as string, r.requester_id as string]));
    return rows.map((r) => ({
      ...(r as unknown as Reservation),
      requester: people.get(r.requester_id as string) ?? null,
      owner: people.get(r.owner_id as string) ?? null,
    }));
  }

  // ── Auth ──────────────────────────────────────────────────────────────
  async getCurrentProfile(): Promise<Profile | null> {
    const db = await this.db();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return null;
    const { data } = await db.from("profiles").select("*").eq("id", auth.user.id).maybeSingle();
    return (data as Profile) ?? null;
  }

  async signIn(email: string, password: string): Promise<ActionResult<{ role: Role }>> {
    const db = await this.db();
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) {
      if (/confirm/i.test(error.message)) return { ok: false, error: "Please confirm your email first — check your inbox for the link." };
      return { ok: false, error: "That email and password don’t match an account." };
    }
    const { data: profile } = await db.from("profiles").select("is_suspended, role").eq("id", data.user.id).maybeSingle();
    if (profile?.is_suspended) {
      await db.auth.signOut();
      return { ok: false, error: "This account is suspended. Contact the OFF-CUT team." };
    }
    return { ok: true, data: { role: (profile?.role ?? "student") as Role } };
  }

  async signUp(input: SignUpInput): Promise<ActionResult<{ needsConfirmation: boolean }>> {
    const settings = await this.getSettings();
    if (!isEmailDomainAllowed(input.email, settings.allowed_email_domains)) {
      return { ok: false, error: `Use your university email (${settings.allowed_email_domains.map((d) => "@" + d).join(", ")}).` };
    }
    const db = await this.db();
    const { data, error } = await db.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: `${SITE_URL}/auth/confirm?next=/dashboard`,
        data: { full_name: input.full_name, department: input.department, year_of_study: input.year_of_study },
      },
    });
    if (error) {
      if (/registered|exists/i.test(error.message)) return { ok: false, error: "An account with this email already exists. Try signing in." };
      if (/university email/i.test(error.message) || /database error/i.test(error.message)) {
        return { ok: false, error: "Please register with your university email address." };
      }
      return { ok: false, error: error.message };
    }
    // When email confirmation is on, Supabase returns a user without a session.
    return { ok: true, data: { needsConfirmation: !data.session } };
  }

  async signOut() {
    const db = await this.db();
    await db.auth.signOut();
  }

  async requestPasswordReset(email: string): Promise<ActionResult> {
    const db = await this.db();
    await db.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/auth/confirm?next=/reset-password` });
    // Same response whether or not the account exists.
    return { ok: true, message: "If an account exists for that email, a reset link is on its way." };
  }

  async updatePassword(_viewer: Viewer, password: string): Promise<ActionResult> {
    const db = await this.db();
    const { error } = await db.auth.updateUser({ password });
    if (error) return { ok: false, error: error.message };
    return { ok: true, message: "Password updated." };
  }

  async updateProfile(viewer: Viewer, input: { full_name: string; department: string; year_of_study: string }): Promise<ActionResult> {
    const db = await this.db();
    const { error } = await db.from("profiles").update(input).eq("id", viewer.id);
    return error ? fail(error) : { ok: true, message: "Profile saved." };
  }

  // ── Settings & locations ─────────────────────────────────────────────
  async getSettings(): Promise<PlatformSettings> {
    const db = await this.db();
    const { data } = await db.from("platform_settings").select("*").maybeSingle();
    return (
      (data as PlatformSettings) ?? {
        require_listing_approval: false,
        pickup_window_days: 3,
        allowed_email_domains: [],
        station_notice: null,
        updated_at: new Date().toISOString(),
      }
    );
  }

  async updateSettings(_viewer: Viewer, input: Omit<PlatformSettings, "updated_at">): Promise<ActionResult> {
    const db = await this.db();
    const { data, error } = await db.from("platform_settings").update(input).eq("id", true).select("id");
    if (error) return fail(error);
    if (!data?.length) return { ok: false, error: "Only super admins can change platform settings." };
    return { ok: true, message: "Settings saved." };
  }

  async listLocations(opts?: { includeInactive?: boolean }): Promise<PickupLocation[]> {
    const db = await this.db();
    let q = db.from("pickup_locations").select("*").order("name");
    if (!opts?.includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data as PickupLocation[]) ?? [];
  }

  async saveLocation(_viewer: Viewer, input: LocationInput & { id?: string }): Promise<ActionResult<{ id: string }>> {
    const db = await this.db();
    const { id, ...values } = input;
    const { data, error } = id
      ? await db.from("pickup_locations").update(values).eq("id", id).select("id")
      : await db.from("pickup_locations").insert(values).select("id");
    if (error) return fail(error);
    if (!data?.length) return { ok: false, error: "You don’t have permission to do that." };
    return { ok: true, data: { id: data[0].id }, message: "Location saved." };
  }

  async deleteLocation(_viewer: Viewer, id: string): Promise<ActionResult> {
    const db = await this.db();
    const { error, count } = await db.from("pickup_locations").delete({ count: "exact" }).eq("id", id);
    if (error?.code === "23503") return { ok: false, error: "Listings still use this location. Mark it inactive instead." };
    if (error) return fail(error);
    if (!count) return { ok: false, error: "Only super admins can remove locations." };
    return { ok: true, message: "Location removed." };
  }

  // ── Materials ─────────────────────────────────────────────────────────
  private applyFilters(query: Builder, f: MaterialFilters): Builder {
    let q = query;
    const tokens = sanitizeTokens(f.q ?? "");
    if (tokens.length) q = q.textSearch("search", tokens.map((t) => `${t}:*`).join(" & "), { config: "simple" });
    if (f.category) q = q.eq("category", f.category);
    if (f.condition) q = q.eq("condition", f.condition);
    if (f.location) q = q.eq("pickup_location_id", f.location);
    const sort = f.sort ?? "newest";
    if (sort === "availability") q = q.order("quantity", { ascending: false });
    q = q.order("created_at", { ascending: sort === "oldest" });
    return q;
  }

  async listMaterials(filters: MaterialFilters): Promise<Material[]> {
    const db = await this.db();
    let q: Builder = db.from("materials").select(MATERIAL_SELECT).limit(120);
    q = filters.availability === "all" ? q.in("status", PUBLIC_MATERIAL_STATUSES) : q.eq("status", "available").gt("quantity", 0);
    q = this.applyFilters(q, filters);
    const { data, error } = await q;
    if (error) console.error("[supabase] listMaterials", error);
    let rows = (data as Row[]) ?? [];
    if (filters.sort === "availability") {
      rows = [...rows].sort((a, b) => Number(b.status === "available") - Number(a.status === "available"));
    }
    return this.withOwners(db, rows);
  }

  async getMaterial(_viewer: Viewer | null, id: string): Promise<Material | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const db = await this.db();
    const { data } = await db.from("materials").select(MATERIAL_SELECT).eq("id", id).maybeSingle();
    if (!data) return null;
    const [m] = await this.withOwners(db, [data as Row]);
    return m;
  }

  async listMaterialsByOwner(viewer: Viewer): Promise<Material[]> {
    const db = await this.db();
    const { data } = await db.from("materials").select(MATERIAL_SELECT).eq("owner_id", viewer.id).order("created_at", { ascending: false });
    return this.withOwners(db, (data as Row[]) ?? []);
  }

  async uploadImage(viewer: Viewer, file: ImageUpload): Promise<string> {
    const db = await this.db();
    const path = `${viewer.id}/${randomUUID()}.${file.ext}`;
    const { error } = await db.storage.from("material-images").upload(path, file.bytes, { contentType: file.contentType, upsert: false });
    if (error) throw new Error(`Image upload failed: ${error.message}`);
    return db.storage.from("material-images").getPublicUrl(path).data.publicUrl;
  }

  async createMaterial(viewer: Viewer, input: MaterialInput, images: string[]): Promise<ActionResult<{ id: string }>> {
    const db = await this.db();
    const { data, error } = await db
      .from("materials")
      .insert({ ...input, owner_id: viewer.id, images })
      .select("id")
      .single();
    if (error) return fail(error);
    return { ok: true, data: { id: data.id } };
  }

  async updateMaterial(_viewer: Viewer, id: string, input: MaterialInput, images: string[]): Promise<ActionResult> {
    const db = await this.db();
    const { data, error } = await db.from("materials").update({ ...input, images }).eq("id", id).select("id");
    if (error) return fail(error);
    if (!data?.length) return { ok: false, error: "You can only edit your own listings." };
    return { ok: true, message: "Listing updated." };
  }

  async setMaterialStatus(_viewer: Viewer, id: string, status: MaterialStatus): Promise<ActionResult> {
    const db = await this.db();
    const { data, error } = await db.from("materials").update({ status }).eq("id", id).select("id");
    if (error) return fail(error);
    if (!data?.length) return { ok: false, error: "You can only manage your own listings." };
    return { ok: true, message: "Listing updated." };
  }

  async deleteMaterial(viewer: Viewer, id: string): Promise<ActionResult<{ archived: boolean }>> {
    const db = await this.db();
    const { data: related } = await db.from("reservations").select("id, status").eq("material_id", id);
    const rows = (related ?? []) as { status: ReservationStatus }[];
    if (rows.some((r) => ACTIVE_RESERVATION_STATUSES.includes(r.status))) {
      return { ok: false, error: "This listing has active reservations. Cancel or complete them first." };
    }
    if (rows.length > 0) {
      const res = await this.setMaterialStatus(viewer, id, "archived");
      return res.ok ? { ok: true, data: { archived: true }, message: "Listing archived (it has exchange history)." } : res;
    }
    const { error, count } = await db.from("materials").delete({ count: "exact" }).eq("id", id);
    if (error?.code === "23503") {
      const res = await this.setMaterialStatus(viewer, id, "archived");
      return res.ok ? { ok: true, data: { archived: true }, message: "Listing archived (it has exchange history)." } : res;
    }
    if (error) return fail(error);
    if (!count) return { ok: false, error: "You can only delete your own listings." };
    return { ok: true, data: { archived: false }, message: "Listing deleted." };
  }

  // ── Reservations ──────────────────────────────────────────────────────
  async reserve(_viewer: Viewer, materialId: string, quantity: number, note: string | null): Promise<ActionResult<{ id: string }>> {
    const db = await this.db();
    const { data, error } = await db.rpc("reserve_material", { p_material_id: materialId, p_quantity: quantity, p_note: note });
    if (error) return fail(error);
    return { ok: true, data: { id: data as string } };
  }

  async listReservations(viewer: Viewer, scope: "mine" | "incoming"): Promise<Reservation[]> {
    const db = await this.db();
    const { data } = await db
      .from("reservations")
      .select(RESERVATION_SELECT)
      .eq(scope === "mine" ? "requester_id" : "owner_id", viewer.id)
      .order("reserved_at", { ascending: false });
    return this.withParties(db, (data as Row[]) ?? []);
  }

  async getReservation(_viewer: Viewer, id: string): Promise<Reservation | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const db = await this.db();
    const { data } = await db.from("reservations").select(RESERVATION_SELECT).eq("id", id).maybeSingle();
    if (!data) return null;
    const [r] = await this.withParties(db, [data as Row]);
    return r;
  }

  async getPickupPass(_viewer: Viewer, id: string): Promise<PickupPass | null> {
    const db = await this.db();
    const { data } = await db.rpc("get_pickup_pass", { p_id: id });
    const row = Array.isArray(data) ? data[0] : null;
    return row ? (row as PickupPass) : null;
  }

  private async rpcAction(fn: string, args: Record<string, unknown>, message: string): Promise<ActionResult> {
    const db = await this.db();
    const { error } = await db.rpc(fn, args);
    return error ? fail(error) : { ok: true, message };
  }

  confirmReservation(_viewer: Viewer, id: string) {
    return this.rpcAction("confirm_reservation", { p_id: id }, "Reservation confirmed. A pickup code has been issued.");
  }

  markReady(_viewer: Viewer, id: string) {
    return this.rpcAction("mark_reservation_ready", { p_id: id }, "Marked ready for pickup. The student has been notified.");
  }

  cancelReservation(_viewer: Viewer, id: string, reason: string | null) {
    return this.rpcAction("cancel_reservation", { p_id: id, p_reason: reason }, "Reservation cancelled and quantity released.");
  }

  async lookupPickup(viewer: Viewer, by: { code?: string; token?: string }): Promise<ActionResult<Reservation>> {
    const db = await this.db();
    const { data, error } = await db.rpc("lookup_pickup", { p_code: by.code ?? null, p_token: by.token ?? null });
    if (error) return fail(error);
    const r = await this.getReservation(viewer, data as string);
    return r ? { ok: true, data: r } : { ok: false, error: "No reservation matches that code." };
  }

  completePickup(_viewer: Viewer, id: string) {
    return this.rpcAction("complete_pickup", { p_id: id }, "Handover complete. Reservation marked collected.");
  }

  async expireOverdue(): Promise<number> {
    const db = await this.db();
    const { data: auth } = await db.auth.getUser();
    if (!auth.user) return 0;
    const { data } = await db.rpc("expire_overdue_reservations");
    return (data as number) ?? 0;
  }

  // ── Notifications ─────────────────────────────────────────────────────
  async listNotifications(viewer: Viewer, limit = 50): Promise<Notification[]> {
    const db = await this.db();
    const { data } = await db.from("notifications").select("*").eq("user_id", viewer.id).order("created_at", { ascending: false }).limit(limit);
    return (data as Notification[]) ?? [];
  }

  async unreadCount(viewer: Viewer): Promise<number> {
    const db = await this.db();
    const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", viewer.id).eq("is_read", false);
    return count ?? 0;
  }

  async markNotificationsRead(viewer: Viewer, ids: string[] | "all") {
    const db = await this.db();
    let q = db.from("notifications").update({ is_read: true }).eq("user_id", viewer.id);
    if (ids !== "all") q = q.in("id", ids);
    await q;
  }

  // ── Admin (RLS returns everything only to staff; actions also check roles) ─
  async adminStats(): Promise<AdminStats> {
    const db = await this.db();
    const count = async (table: string, build: (q: Builder) => unknown) => {
      const q = db.from(table).select("id", { count: "exact", head: true });
      const { count: c } = (await build(q)) as { count: number | null };
      return c ?? 0;
    };
    const [totalListings, availableListings, pendingReview, activeReservations, pendingPickups, collectedReservations, students] = await Promise.all([
      count("materials", (q) => q.not("status", "in", "(archived,rejected)")),
      count("materials", (q) => q.eq("status", "available").gt("quantity", 0)),
      count("materials", (q) => q.eq("status", "pending_review")),
      count("reservations", (q) => q.in("status", ACTIVE_RESERVATION_STATUSES)),
      count("reservations", (q) => q.in("status", ["confirmed", "ready_for_pickup"])),
      count("reservations", (q) => q.eq("status", "collected")),
      count("profiles", (q) => q.eq("role", "student")),
    ]);
    return { totalListings, availableListings, pendingReview, activeReservations, pendingPickups, collectedReservations, students };
  }

  async adminListMaterials(_viewer: Viewer, filters: AdminMaterialFilters): Promise<Material[]> {
    const db = await this.db();
    let q: Builder = db.from("materials").select(MATERIAL_SELECT).limit(300);
    if (filters.status && filters.status !== "all") q = q.eq("status", filters.status);
    q = this.applyFilters(q, filters);
    const { data } = await q;
    const rows = (data as Row[]) ?? [];
    const ids = rows.map((r) => r.id as string);
    const { data: active } = ids.length
      ? await db.from("reservations").select("material_id").in("material_id", ids).in("status", ACTIVE_RESERVATION_STATUSES)
      : { data: [] };
    const counts = new Map<string, number>();
    for (const r of (active ?? []) as { material_id: string }[]) counts.set(r.material_id, (counts.get(r.material_id) ?? 0) + 1);
    const out = await this.withOwners(db, rows);
    return out.map((m) => ({ ...m, active_reservations: counts.get(m.id) ?? 0 }));
  }

  async adminListReservations(_viewer: Viewer, status: ReservationStatus | "active" | "all" = "active"): Promise<Reservation[]> {
    const db = await this.db();
    let q = db.from("reservations").select(RESERVATION_SELECT).order("reserved_at", { ascending: false }).limit(300);
    if (status === "active") q = q.in("status", ACTIVE_RESERVATION_STATUSES);
    else if (status !== "all") q = q.eq("status", status);
    const { data } = await q;
    return this.withParties(db, (data as Row[]) ?? []);
  }

  async adminListUsers(): Promise<UserSummary[]> {
    const db = await this.db();
    const [{ data: users }, { data: mats }, { data: res }] = await Promise.all([
      db.from("profiles").select("*").order("created_at", { ascending: false }),
      db.from("materials").select("owner_id"),
      db.from("reservations").select("requester_id, status"),
    ]);
    return ((users as Profile[]) ?? []).map((u) => ({
      ...u,
      listings: (mats ?? []).filter((m: { owner_id: string }) => m.owner_id === u.id).length,
      reservations: (res ?? []).filter((r: { requester_id: string }) => r.requester_id === u.id).length,
      collected: (res ?? []).filter((r: { requester_id: string; status: string }) => r.requester_id === u.id && r.status === "collected").length,
    }));
  }

  adminSetSuspended(_viewer: Viewer, userId: string, suspended: boolean) {
    return this.rpcAction("admin_set_user", { p_user: userId, p_role: null, p_suspended: suspended }, suspended ? "Account suspended." : "Account reactivated.");
  }

  adminSetRole(_viewer: Viewer, userId: string, role: Role) {
    return this.rpcAction("admin_set_user", { p_user: userId, p_role: role, p_suspended: null }, "Role updated.");
  }

  async adminUpdateInventory(_viewer: Viewer, id: string, input: { quantity: number; storage_location: string | null }): Promise<ActionResult> {
    const db = await this.db();
    const { data, error } = await db.from("materials").update(input).eq("id", id).select("id");
    if (error) return fail(error);
    if (!data?.length) return { ok: false, error: "Material not found." };
    return { ok: true, message: "Inventory updated." };
  }

  async adminReports(): Promise<ReportData> {
    const db = await this.db();
    const [{ data: mats }, { data: res }] = await Promise.all([
      db.from("materials").select("id, category, created_at"),
      db.from("reservations").select("material_id, status, quantity, collected_at"),
    ]);
    const materials = (mats ?? []) as { id: string; category: string; created_at: string }[];
    const reservations = (res ?? []) as { material_id: string; status: string; quantity: number; collected_at: string | null }[];
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() - (5 - i));
      return d.toISOString().slice(0, 7);
    });
    const catOf = new Map(materials.map((m) => [m.id, m.category]));
    return {
      listingsByMonth: months.map((mo) => ({ month: mo, count: materials.filter((m) => m.created_at.slice(0, 7) === mo).length })),
      completedByMonth: months.map((mo) => ({ month: mo, count: reservations.filter((r) => r.collected_at?.slice(0, 7) === mo).length })),
      byCategory: Array.from(new Set(materials.map((m) => m.category))).map((category) => {
        const rs = reservations.filter((r) => catOf.get(r.material_id) === category);
        const collected = rs.filter((r) => r.status === "collected");
        return {
          category,
          listings: materials.filter((m) => m.category === category).length,
          reservations: rs.length,
          collected: collected.length,
          quantityCollected: collected.reduce((s, r) => s + r.quantity, 0),
        };
      }),
      totals: {
        listings: materials.length,
        reservations: reservations.length,
        collected: reservations.filter((r) => r.status === "collected").length,
        cancelled: reservations.filter((r) => r.status === "cancelled").length,
        expired: reservations.filter((r) => r.status === "expired").length,
      },
    };
  }

  async recentActivity(_viewer: Viewer, limit = 30): Promise<ActivityLog[]> {
    const db = await this.db();
    const { data } = await db
      .from("activity_logs")
      .select("*, actor:profiles(full_name)")
      .order("created_at", { ascending: false })
      .limit(limit);
    return ((data ?? []) as (ActivityLog & { actor: { full_name: string } | null })[]).map(({ actor, ...a }) => ({
      ...a,
      actor_name: a.actor_id ? (actor?.full_name ?? null) : "System",
    }));
  }
}
