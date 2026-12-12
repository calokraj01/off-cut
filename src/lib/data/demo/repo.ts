import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { ACTIVE_RESERVATION_STATUSES, PUBLIC_MATERIAL_STATUSES, categoryLabel } from "../../constants";
import { isEmailDomainAllowed } from "../../config";
import { generatePickupCode, generateQrToken } from "../../codes";
import { displayName } from "../../format";
import { isStaff, isSuperAdmin } from "../../roles";
import type {
  ActionResult,
  ActivityLog,
  Material,
  MaterialFilters,
  MaterialStatus,
  Notification,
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
import { createDemoSession, destroyDemoSession, readDemoSession } from "./session";
import {
  DEMO_UPLOAD_DIR,
  type DemoDB,
  type DemoMaterial,
  type DemoReservation,
  hashPassword,
  mutateDb,
  readDb,
  verifyPassword,
} from "./store";

const DAY = 86_400_000;
const fail = (error: string, fieldErrors?: Record<string, string>) => ({ ok: false as const, error, fieldErrors });
const isActive = (s: ReservationStatus) => ACTIVE_RESERVATION_STATUSES.includes(s);

/** Thrown inside mutateDb to abort the write and return a friendly error. */
class RuleError extends Error {}

function toPublic(u: Profile | undefined): PublicProfile | null {
  return u ? { id: u.id, display_name: displayName(u.full_name), department: u.department || null } : null;
}

function stripUser({ password_hash: _pw, ...p }: DemoDB["users"][number]): Profile {
  void _pw;
  return p;
}

function hydrateMaterial(db: DemoDB, m: DemoMaterial): Material {
  return {
    ...m,
    pickup_location: db.locations.find((l) => l.id === m.pickup_location_id) ?? null,
    owner: toPublic(db.users.find((u) => u.id === m.owner_id)),
    active_reservations: db.reservations.filter((r) => r.material_id === m.id && isActive(r.status)).length,
  };
}

function hydrateReservation(db: DemoDB, r: DemoReservation): Reservation {
  const { pickup_code: _c, qr_token: _t, ...rest } = r;
  void _c;
  void _t;
  const m = db.materials.find((x) => x.id === r.material_id);
  return {
    ...rest,
    material: m
      ? {
          id: m.id, name: m.name, category: m.category, unit: m.unit, images: m.images, dimensions: m.dimensions,
          status: m.status, storage_location: m.storage_location, is_sample: m.is_sample,
          pickup_location: db.locations.find((l) => l.id === m.pickup_location_id) ?? null,
        }
      : undefined,
    requester: toPublic(db.users.find((u) => u.id === r.requester_id)),
    owner: toPublic(db.users.find((u) => u.id === r.owner_id)),
  };
}

function notify(db: DemoDB, user_id: string, title: string, message: string, type: string, link: string | null) {
  db.notifications.push({ id: randomUUID(), user_id, title, message, type, link, is_read: false, created_at: new Date().toISOString() });
}

function log(db: DemoDB, actor_id: string | null, action: string, entity_type: string, entity_id: string | null, details: string | null) {
  db.activity.push({ id: randomUUID(), actor_id, action, entity_type, entity_id, details, created_at: new Date().toISOString() });
  if (db.activity.length > 2000) db.activity.splice(0, db.activity.length - 2000);
}

/** Re-checks the viewer against stored data: role and suspension are never taken from the caller. */
function actor(db: DemoDB, viewer: Viewer) {
  const u = db.users.find((x) => x.id === viewer.id);
  if (!u) throw new RuleError("Your account could not be found. Please sign in again.");
  if (u.is_suspended) throw new RuleError("Your account is suspended. Contact the OFF-CUT team.");
  return u;
}

function restoreQuantity(m: DemoMaterial, qty: number) {
  m.quantity += qty;
  if (m.status === "reserved" || m.status === "exchanged") m.status = "available";
  m.updated_at = new Date().toISOString();
}

async function guard<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof RuleError) return fail(e.message);
    throw e;
  }
}

function matchesQuery(m: DemoMaterial, q: string) {
  const hay = [m.name, m.description, m.dimensions ?? "", categoryLabel(m.category), ...m.keywords].join(" ").toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((t) => hay.includes(t) || hay.replace(/\s+/g, "").includes(t));
}

function applyFilters(list: DemoMaterial[], f: MaterialFilters) {
  let out = list;
  if (f.q?.trim()) out = out.filter((m) => matchesQuery(m, f.q!.trim()));
  if (f.category) out = out.filter((m) => m.category === f.category);
  if (f.condition) out = out.filter((m) => m.condition === f.condition);
  if (f.location) out = out.filter((m) => m.pickup_location_id === f.location);
  const sort = f.sort ?? "newest";
  out = [...out].sort((a, b) => {
    if (sort === "availability") {
      const av = (m: DemoMaterial) => (m.status === "available" && m.quantity > 0 ? 1 : 0);
      return av(b) - av(a) || b.quantity - a.quantity || b.created_at.localeCompare(a.created_at);
    }
    if (sort === "oldest") return a.created_at.localeCompare(b.created_at);
    return b.created_at.localeCompare(a.created_at);
  });
  return out;
}

function expireIn(db: DemoDB): number {
  const now = Date.now();
  let count = 0;
  for (const r of db.reservations) {
    if (isActive(r.status) && r.pickup_deadline && new Date(r.pickup_deadline).getTime() < now) {
      r.status = "expired";
      r.cancelled_at = new Date().toISOString();
      const m = db.materials.find((x) => x.id === r.material_id);
      if (m) restoreQuantity(m, r.quantity);
      notify(db, r.requester_id, "Reservation expired", `Your reservation for “${m?.name ?? "a material"}” passed its pickup deadline and was released.`, "reservation", `/reservations/${r.id}`);
      log(db, null, "reservation.expired", "reservation", r.id, m?.name ?? null);
      count++;
    }
  }
  return count;
}

export class DemoRepo implements Repo {
  readonly mode = "demo" as const;

  // ── Auth ──────────────────────────────────────────────────────────────
  async getCurrentProfile(): Promise<Profile | null> {
    const id = await readDemoSession();
    if (!id) return null;
    const db = await readDb();
    const u = db.users.find((x) => x.id === id);
    return u ? stripUser(u) : null;
  }

  async signIn(email: string, password: string): Promise<ActionResult<{ role: Role }>> {
    const db = await readDb();
    const u = db.users.find((x) => x.email === email.toLowerCase());
    if (!u || !verifyPassword(password, u.password_hash)) return fail("That email and password don’t match an account.");
    if (u.is_suspended) return fail("This account is suspended. Contact the OFF-CUT team.");
    await createDemoSession(u.id);
    return { ok: true, data: { role: u.role } };
  }

  async signUp(input: SignUpInput): Promise<ActionResult<{ needsConfirmation: boolean }>> {
    return guard(async () => {
      const id = await mutateDb((db) => {
        if (!isEmailDomainAllowed(input.email, db.settings.allowed_email_domains)) {
          throw new RuleError(`Use your university email (${db.settings.allowed_email_domains.map((d) => "@" + d).join(", ")}).`);
        }
        if (db.users.some((u) => u.email === input.email)) throw new RuleError("An account with this email already exists. Try signing in.");
        const id = randomUUID();
        db.users.push({
          id, full_name: input.full_name, email: input.email, department: input.department, year_of_study: input.year_of_study,
          role: "student", avatar_url: null, is_suspended: false, created_at: new Date().toISOString(), password_hash: hashPassword(input.password),
        });
        notify(db, id, "Welcome to OFF-CUT", "Find what you need, list what you don’t. Start by exploring materials or listing your leftovers.", "system", "/explore");
        log(db, id, "user.registered", "profile", id, null);
        return id;
      });
      await createDemoSession(id);
      return { ok: true, data: { needsConfirmation: false } };
    });
  }

  async signOut() {
    await destroyDemoSession();
  }

  async requestPasswordReset(): Promise<ActionResult> {
    // Demo mode cannot send email. The UI explains this; we never reveal whether an account exists.
    return { ok: true, message: "Demo mode does not send emails. Demo accounts use the password shown on the sign-in page." };
  }

  async updatePassword(viewer: Viewer, password: string): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        u.password_hash = hashPassword(password);
        log(db, u.id, "user.password_changed", "profile", u.id, null);
      });
      return { ok: true, message: "Password updated." };
    });
  }

  async updateProfile(viewer: Viewer, input: { full_name: string; department: string; year_of_study: string }): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        u.full_name = input.full_name;
        u.department = input.department;
        u.year_of_study = input.year_of_study;
      });
      return { ok: true, message: "Profile saved." };
    });
  }

  // ── Settings & locations ─────────────────────────────────────────────
  async getSettings(): Promise<PlatformSettings> {
    return (await readDb()).settings;
  }

  async updateSettings(viewer: Viewer, input: Omit<PlatformSettings, "updated_at">): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isSuperAdmin(u.role)) throw new RuleError("Only super admins can change platform settings.");
        db.settings = { ...input, updated_at: new Date().toISOString() };
        log(db, u.id, "settings.updated", "settings", null, null);
      });
      return { ok: true, message: "Settings saved." };
    });
  }

  async listLocations(opts?: { includeInactive?: boolean }) {
    const db = await readDb();
    return db.locations.filter((l) => opts?.includeInactive || l.is_active).sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveLocation(viewer: Viewer, input: LocationInput & { id?: string }): Promise<ActionResult<{ id: string }>> {
    return guard(async () => {
      const id = await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isStaff(u.role)) throw new RuleError("Only station staff can manage locations.");
        if (input.id) {
          const loc = db.locations.find((l) => l.id === input.id);
          if (!loc) throw new RuleError("Location not found.");
          Object.assign(loc, { ...input, id: loc.id });
          log(db, u.id, "location.updated", "pickup_location", loc.id, loc.name);
          return loc.id;
        }
        if (!isSuperAdmin(u.role)) throw new RuleError("Only super admins can add new station locations.");
        const id = randomUUID();
        db.locations.push({ ...input, id });
        log(db, u.id, "location.created", "pickup_location", id, input.name);
        return id;
      });
      return { ok: true, data: { id }, message: "Location saved." };
    });
  }

  async deleteLocation(viewer: Viewer, id: string): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isSuperAdmin(u.role)) throw new RuleError("Only super admins can remove locations.");
        if (db.materials.some((m) => m.pickup_location_id === id)) {
          throw new RuleError("Listings still use this location. Mark it inactive instead.");
        }
        db.locations = db.locations.filter((l) => l.id !== id);
        log(db, u.id, "location.deleted", "pickup_location", id, null);
      });
      return { ok: true, message: "Location removed." };
    });
  }

  // ── Materials ─────────────────────────────────────────────────────────
  async listMaterials(filters: MaterialFilters): Promise<Material[]> {
    const db = await readDb();
    const visible = db.materials.filter((m) =>
      filters.availability === "all"
        ? PUBLIC_MATERIAL_STATUSES.includes(m.status)
        : m.status === "available" && m.quantity > 0,
    );
    return applyFilters(visible, filters).map((m) => hydrateMaterial(db, m));
  }

  async getMaterial(viewer: Viewer | null, id: string): Promise<Material | null> {
    const db = await readDb();
    const m = db.materials.find((x) => x.id === id);
    if (!m) return null;
    const viewerRole = viewer ? db.users.find((u) => u.id === viewer.id)?.role : null;
    const canSeeAll = viewer && (m.owner_id === viewer.id || isStaff(viewerRole));
    if (!canSeeAll && !PUBLIC_MATERIAL_STATUSES.includes(m.status)) return null;
    return hydrateMaterial(db, m);
  }

  async listMaterialsByOwner(viewer: Viewer): Promise<Material[]> {
    const db = await readDb();
    return db.materials
      .filter((m) => m.owner_id === viewer.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((m) => hydrateMaterial(db, m));
  }

  async uploadImage(viewer: Viewer, file: ImageUpload): Promise<string> {
    const name = `${viewer.id.slice(0, 8)}-${randomUUID()}.${file.ext}`;
    await mkdir(DEMO_UPLOAD_DIR, { recursive: true });
    await writeFile(path.join(DEMO_UPLOAD_DIR, name), file.bytes);
    return `/api/uploads/${name}`;
  }

  async createMaterial(viewer: Viewer, input: MaterialInput, images: string[]): Promise<ActionResult<{ id: string }>> {
    return guard(async () => {
      const id = await mutateDb((db) => {
        const u = actor(db, viewer);
        const loc = db.locations.find((l) => l.id === input.pickup_location_id && l.is_active);
        if (!loc) throw new RuleError("Choose an open pickup location.");
        const now = new Date().toISOString();
        const id = randomUUID();
        db.materials.push({
          id, owner_id: u.id, ...input, images, status: db.settings.require_listing_approval ? "pending_review" : "available",
          storage_location: null, is_sample: false, created_at: now, updated_at: now,
        });
        log(db, u.id, "material.created", "material", id, input.name);
        if (db.settings.require_listing_approval) {
          notify(db, u.id, "Listing submitted", `“${input.name}” will appear once the station team has reviewed it.`, "listing", `/materials/${id}`);
        }
        return id;
      });
      return { ok: true, data: { id } };
    });
  }

  async updateMaterial(viewer: Viewer, id: string, input: MaterialInput, images: string[]): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        const m = db.materials.find((x) => x.id === id);
        if (!m) throw new RuleError("Listing not found.");
        if (m.owner_id !== u.id && !isStaff(u.role)) throw new RuleError("You can only edit your own listings.");
        if (["archived", "rejected"].includes(m.status) && !isStaff(u.role)) throw new RuleError("This listing can no longer be edited.");
        if (input.pickup_location_id !== m.pickup_location_id && !db.locations.some((l) => l.id === input.pickup_location_id && l.is_active)) {
          throw new RuleError("Choose an open pickup location.");
        }
        Object.assign(m, input, { images, updated_at: new Date().toISOString() });
        if (m.quantity > 0 && (m.status === "reserved" || m.status === "exchanged")) m.status = "available";
        if (m.quantity === 0 && m.status === "available") {
          m.status = db.reservations.some((r) => r.material_id === m.id && isActive(r.status)) ? "reserved" : "unavailable";
        }
        log(db, u.id, "material.updated", "material", id, m.name);
      });
      return { ok: true, message: "Listing updated." };
    });
  }

  async setMaterialStatus(viewer: Viewer, id: string, status: MaterialStatus): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        const m = db.materials.find((x) => x.id === id);
        if (!m) throw new RuleError("Listing not found.");
        const staff = isStaff(u.role);
        if (m.owner_id !== u.id && !staff) throw new RuleError("You can only manage your own listings.");
        const ownerAllowed: MaterialStatus[] = ["available", "unavailable", "archived"];
        if (!staff && !ownerAllowed.includes(status)) throw new RuleError("That status can only be set by station staff.");
        if (!staff && ["pending_review", "rejected"].includes(m.status)) throw new RuleError("This listing is waiting for, or failed, station review.");
        const hasActive = db.reservations.some((r) => r.material_id === m.id && isActive(r.status));
        if ((status === "archived" || status === "rejected") && hasActive) {
          throw new RuleError("This listing has active reservations. Cancel or complete them first.");
        }
        if (status === "available" && m.quantity === 0) throw new RuleError("Add quantity before marking this available.");
        const previous = m.status;
        m.status = status;
        m.updated_at = new Date().toISOString();
        log(db, u.id, `material.${status}`, "material", m.id, m.name);
        if (staff && m.owner_id !== u.id) {
          if (previous === "pending_review" && status === "available") notify(db, m.owner_id, "Listing approved", `“${m.name}” is now visible to everyone.`, "listing", `/materials/${m.id}`);
          if (status === "rejected") notify(db, m.owner_id, "Listing not approved", `The station team did not approve “${m.name}”. Check the listing guidelines and try again.`, "listing", `/materials/${m.id}`);
          if (status === "archived") notify(db, m.owner_id, "Listing archived", `The station team archived “${m.name}”.`, "listing", `/materials/${m.id}`);
        }
      });
      return { ok: true, message: "Listing updated." };
    });
  }

  async deleteMaterial(viewer: Viewer, id: string): Promise<ActionResult<{ archived: boolean }>> {
    return guard(async () => {
      const archived = await mutateDb((db) => {
        const u = actor(db, viewer);
        const m = db.materials.find((x) => x.id === id);
        if (!m) throw new RuleError("Listing not found.");
        if (m.owner_id !== u.id && !isStaff(u.role)) throw new RuleError("You can only delete your own listings.");
        const related = db.reservations.filter((r) => r.material_id === id);
        if (related.some((r) => isActive(r.status))) throw new RuleError("This listing has active reservations. Cancel or complete them first.");
        if (related.length > 0) {
          m.status = "archived";
          m.updated_at = new Date().toISOString();
          log(db, u.id, "material.archived", "material", id, m.name);
          return true;
        }
        db.materials = db.materials.filter((x) => x.id !== id);
        log(db, u.id, "material.deleted", "material", id, m.name);
        return false;
      });
      return { ok: true, data: { archived }, message: archived ? "Listing archived (it has exchange history)." : "Listing deleted." };
    });
  }

  // ── Reservations ──────────────────────────────────────────────────────
  async reserve(viewer: Viewer, materialId: string, quantity: number, note: string | null): Promise<ActionResult<{ id: string }>> {
    return guard(async () => {
      const id = await mutateDb((db) => {
        expireIn(db);
        const u = actor(db, viewer);
        const m = db.materials.find((x) => x.id === materialId);
        if (!m || !PUBLIC_MATERIAL_STATUSES.includes(m.status)) throw new RuleError("This material is no longer listed.");
        if (m.owner_id === u.id) throw new RuleError("You can’t reserve your own listing.");
        if (m.status !== "available" || m.quantity < 1) throw new RuleError("This material isn’t available to reserve right now.");
        if (m.available_until && new Date(`${m.available_until}T23:59:59`).getTime() < Date.now()) throw new RuleError("This listing’s availability window has ended.");
        const loc = db.locations.find((l) => l.id === m.pickup_location_id);
        if (!loc?.is_active) throw new RuleError("Its pickup point is closed at the moment, so it can’t be reserved.");
        if (!Number.isInteger(quantity) || quantity < 1) throw new RuleError("Reserve at least 1.");
        if (quantity > m.quantity) throw new RuleError(`Only ${m.quantity} ${m.unit} left — reduce the quantity.`);
        if (db.reservations.some((r) => r.material_id === m.id && r.requester_id === u.id && isActive(r.status))) {
          throw new RuleError("You already have an active reservation for this material.");
        }
        const now = new Date();
        const id = randomUUID();
        db.reservations.push({
          id, material_id: m.id, requester_id: u.id, owner_id: m.owner_id, quantity, status: "pending", note,
          reserved_at: now.toISOString(), confirmed_at: null, ready_at: null,
          pickup_deadline: new Date(now.getTime() + db.settings.pickup_window_days * DAY).toISOString(),
          collected_at: null, cancelled_at: null, cancel_reason: null, pickup_code: null, qr_token: null,
        });
        m.quantity -= quantity;
        if (m.quantity === 0) m.status = "reserved";
        m.updated_at = now.toISOString();
        notify(db, m.owner_id, "New reservation request", `${displayName(u.full_name)} would like ${quantity} ${m.unit} of “${m.name}”.`, "reservation", `/reservations/${id}`);
        log(db, u.id, "reservation.created", "reservation", id, `${quantity} × ${m.name}`);
        return id;
      });
      return { ok: true, data: { id } };
    });
  }

  async listReservations(viewer: Viewer, scope: "mine" | "incoming"): Promise<Reservation[]> {
    const db = await readDb();
    return db.reservations
      .filter((r) => (scope === "mine" ? r.requester_id === viewer.id : r.owner_id === viewer.id))
      .sort((a, b) => b.reserved_at.localeCompare(a.reserved_at))
      .map((r) => hydrateReservation(db, r));
  }

  async getReservation(viewer: Viewer, id: string): Promise<Reservation | null> {
    const db = await readDb();
    const r = db.reservations.find((x) => x.id === id);
    if (!r) return null;
    const role = db.users.find((u) => u.id === viewer.id)?.role;
    if (r.requester_id !== viewer.id && r.owner_id !== viewer.id && !isStaff(role)) return null;
    return hydrateReservation(db, r);
  }

  async getPickupPass(viewer: Viewer, id: string) {
    const db = await readDb();
    const r = db.reservations.find((x) => x.id === id);
    // Only the requester ever sees their own pickup code.
    if (!r || r.requester_id !== viewer.id || !r.pickup_code || !r.qr_token) return null;
    if (r.status !== "confirmed" && r.status !== "ready_for_pickup") return null;
    return { reservation_id: r.id, pickup_code: r.pickup_code, qr_token: r.qr_token };
  }

  async confirmReservation(viewer: Viewer, id: string): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        expireIn(db);
        const u = actor(db, viewer);
        const r = db.reservations.find((x) => x.id === id);
        if (!r) throw new RuleError("Reservation not found.");
        if (r.owner_id !== u.id && !isStaff(u.role)) throw new RuleError("Only the listing owner or station staff can confirm this.");
        if (r.status !== "pending") throw new RuleError(`This reservation is already ${r.status.replace(/_/g, " ")}.`);
        let code = generatePickupCode();
        while (db.reservations.some((x) => x.pickup_code === code)) code = generatePickupCode();
        const now = new Date();
        Object.assign(r, {
          status: "confirmed", confirmed_at: now.toISOString(), pickup_code: code, qr_token: generateQrToken(),
          pickup_deadline: new Date(now.getTime() + db.settings.pickup_window_days * DAY).toISOString(),
        });
        const m = db.materials.find((x) => x.id === r.material_id);
        notify(db, r.requester_id, "Reservation confirmed", `Your reservation for “${m?.name}” is confirmed. Your pickup code is ready.`, "reservation", `/reservations/${r.id}`);
        log(db, u.id, "reservation.confirmed", "reservation", r.id, m?.name ?? null);
      });
      return { ok: true, message: "Reservation confirmed. A pickup code has been issued." };
    });
  }

  async markReady(viewer: Viewer, id: string): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isStaff(u.role)) throw new RuleError("Only station staff can mark items ready for pickup.");
        const r = db.reservations.find((x) => x.id === id);
        if (!r) throw new RuleError("Reservation not found.");
        if (r.status !== "confirmed") throw new RuleError("Only confirmed reservations can be marked ready.");
        r.status = "ready_for_pickup";
        r.ready_at = new Date().toISOString();
        const m = db.materials.find((x) => x.id === r.material_id);
        const loc = db.locations.find((l) => l.id === m?.pickup_location_id);
        notify(db, r.requester_id, "Ready for pickup", `“${m?.name}” is waiting in the pickup rack at ${loc?.name ?? "the OFF-CUT Station"}.`, "pickup", `/reservations/${r.id}`);
        log(db, u.id, "reservation.ready", "reservation", r.id, m?.name ?? null);
      });
      return { ok: true, message: "Marked ready for pickup. The student has been notified." };
    });
  }

  async cancelReservation(viewer: Viewer, id: string, reason: string | null): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        const r = db.reservations.find((x) => x.id === id);
        if (!r) throw new RuleError("Reservation not found.");
        const staff = isStaff(u.role);
        if (r.requester_id !== u.id && r.owner_id !== u.id && !staff) throw new RuleError("You can’t cancel this reservation.");
        if (!isActive(r.status)) throw new RuleError("Only active reservations can be cancelled.");
        r.status = "cancelled";
        r.cancelled_at = new Date().toISOString();
        r.cancel_reason = reason;
        const m = db.materials.find((x) => x.id === r.material_id);
        if (m) restoreQuantity(m, r.quantity);
        const msg = `The reservation for “${m?.name}” was cancelled${reason ? `: ${reason}` : "."}`;
        if (u.id !== r.requester_id) notify(db, r.requester_id, "Reservation cancelled", msg, "reservation", `/reservations/${r.id}`);
        if (u.id !== r.owner_id) notify(db, r.owner_id, "Reservation cancelled", msg, "reservation", `/reservations/${r.id}`);
        log(db, u.id, "reservation.cancelled", "reservation", r.id, m?.name ?? null);
      });
      return { ok: true, message: "Reservation cancelled and quantity released." };
    });
  }

  async lookupPickup(viewer: Viewer, by: { code?: string; token?: string }): Promise<ActionResult<Reservation>> {
    return guard(async () => {
      const found = await mutateDb((db) => {
        expireIn(db);
        const u = actor(db, viewer);
        if (!isStaff(u.role)) throw new RuleError("Only station staff can verify pickups.");
        const r = by.token
          ? db.reservations.find((x) => x.qr_token === by.token)
          : db.reservations.find((x) => x.pickup_code === by.code);
        if (!r) throw new RuleError("No reservation matches that code.");
        log(db, u.id, "pickup.verified", "reservation", r.id, null);
        return hydrateReservation(db, r);
      });
      return { ok: true, data: found };
    });
  }

  async completePickup(viewer: Viewer, id: string): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        expireIn(db);
        const u = actor(db, viewer);
        if (!isStaff(u.role)) throw new RuleError("Only station staff can complete pickups.");
        const r = db.reservations.find((x) => x.id === id);
        if (!r) throw new RuleError("Reservation not found.");
        if (r.status === "collected") throw new RuleError("This pickup was already completed.");
        if (r.status !== "confirmed" && r.status !== "ready_for_pickup") {
          throw new RuleError(`This reservation is ${r.status.replace(/_/g, " ")} and can’t be collected.`);
        }
        r.status = "collected";
        r.collected_at = new Date().toISOString();
        const m = db.materials.find((x) => x.id === r.material_id);
        if (m && m.quantity === 0 && !db.reservations.some((x) => x.material_id === m.id && isActive(x.status))) {
          m.status = "exchanged";
          m.updated_at = new Date().toISOString();
        }
        notify(db, r.requester_id, "Collected — enjoy making", `You collected “${m?.name}”. When you’re done, pass on what’s left.`, "pickup", `/reservations/${r.id}`);
        notify(db, r.owner_id, "Your material found a new home", `“${m?.name}” (${r.quantity} ${m?.unit}) was collected from the station.`, "pickup", `/materials/${m?.id}`);
        log(db, u.id, "pickup.completed", "reservation", r.id, m?.name ?? null);
      });
      return { ok: true, message: "Handover complete. Reservation marked collected." };
    });
  }

  async expireOverdue(): Promise<number> {
    const db = await readDb();
    const due = db.reservations.some(
      (r) => isActive(r.status) && r.pickup_deadline && new Date(r.pickup_deadline).getTime() < Date.now(),
    );
    return due ? mutateDb((d) => expireIn(d)) : 0;
  }

  // ── Notifications ─────────────────────────────────────────────────────
  async listNotifications(viewer: Viewer, limit = 50): Promise<Notification[]> {
    const db = await readDb();
    return db.notifications
      .filter((n) => n.user_id === viewer.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }

  async unreadCount(viewer: Viewer) {
    const db = await readDb();
    return db.notifications.filter((n) => n.user_id === viewer.id && !n.is_read).length;
  }

  async markNotificationsRead(viewer: Viewer, ids: string[] | "all") {
    await mutateDb((db) => {
      for (const n of db.notifications) {
        if (n.user_id === viewer.id && (ids === "all" || ids.includes(n.id))) n.is_read = true;
      }
    });
  }

  // ── Admin ─────────────────────────────────────────────────────────────
  private async staffDb(viewer: Viewer, superOnly = false) {
    const db = await readDb();
    const u = db.users.find((x) => x.id === viewer.id);
    if (!u || u.is_suspended || !(superOnly ? isSuperAdmin(u.role) : isStaff(u.role))) {
      throw new Error("Forbidden");
    }
    return db;
  }

  async adminStats(viewer: Viewer) {
    const db = await this.staffDb(viewer);
    const live = db.materials.filter((m) => !["archived", "rejected"].includes(m.status));
    return {
      totalListings: live.length,
      availableListings: db.materials.filter((m) => m.status === "available" && m.quantity > 0).length,
      pendingReview: db.materials.filter((m) => m.status === "pending_review").length,
      activeReservations: db.reservations.filter((r) => isActive(r.status)).length,
      pendingPickups: db.reservations.filter((r) => r.status === "confirmed" || r.status === "ready_for_pickup").length,
      collectedReservations: db.reservations.filter((r) => r.status === "collected").length,
      students: db.users.filter((u) => u.role === "student").length,
    };
  }

  async adminListMaterials(viewer: Viewer, filters: AdminMaterialFilters) {
    const db = await this.staffDb(viewer);
    const list = db.materials.filter((m) => !filters.status || filters.status === "all" || m.status === filters.status);
    return applyFilters(list, filters).map((m) => hydrateMaterial(db, m));
  }

  async adminListReservations(viewer: Viewer, status: ReservationStatus | "active" | "all" = "active") {
    const db = await this.staffDb(viewer);
    return db.reservations
      .filter((r) => status === "all" || (status === "active" ? isActive(r.status) : r.status === status))
      .sort((a, b) => b.reserved_at.localeCompare(a.reserved_at))
      .map((r) => hydrateReservation(db, r));
  }

  async adminListUsers(viewer: Viewer): Promise<UserSummary[]> {
    const db = await this.staffDb(viewer, true);
    return db.users
      .map((u) => ({
        ...stripUser(u),
        listings: db.materials.filter((m) => m.owner_id === u.id).length,
        reservations: db.reservations.filter((r) => r.requester_id === u.id).length,
        collected: db.reservations.filter((r) => r.requester_id === u.id && r.status === "collected").length,
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async adminSetSuspended(viewer: Viewer, userId: string, suspended: boolean): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isSuperAdmin(u.role)) throw new RuleError("Only super admins can suspend accounts.");
        if (userId === u.id) throw new RuleError("You can’t suspend your own account.");
        const target = db.users.find((x) => x.id === userId);
        if (!target) throw new RuleError("User not found.");
        target.is_suspended = suspended;
        log(db, u.id, suspended ? "user.suspended" : "user.reactivated", "profile", userId, target.full_name);
      });
      return { ok: true, message: suspended ? "Account suspended." : "Account reactivated." };
    });
  }

  async adminSetRole(viewer: Viewer, userId: string, role: Role): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isSuperAdmin(u.role)) throw new RuleError("Only super admins can change roles.");
        if (userId === u.id) throw new RuleError("You can’t change your own role.");
        const target = db.users.find((x) => x.id === userId);
        if (!target) throw new RuleError("User not found.");
        target.role = role;
        log(db, u.id, "user.role_changed", "profile", userId, `${target.full_name} → ${role}`);
      });
      return { ok: true, message: "Role updated." };
    });
  }

  async adminUpdateInventory(viewer: Viewer, id: string, input: { quantity: number; storage_location: string | null }): Promise<ActionResult> {
    return guard(async () => {
      await mutateDb((db) => {
        const u = actor(db, viewer);
        if (!isStaff(u.role)) throw new RuleError("Only station staff can update inventory.");
        const m = db.materials.find((x) => x.id === id);
        if (!m) throw new RuleError("Material not found.");
        m.quantity = input.quantity;
        m.storage_location = input.storage_location;
        const hasActive = db.reservations.some((r) => r.material_id === m.id && isActive(r.status));
        if (m.quantity === 0 && m.status === "available") m.status = hasActive ? "reserved" : "unavailable";
        if (m.quantity > 0 && (m.status === "reserved" || m.status === "exchanged")) m.status = "available";
        m.updated_at = new Date().toISOString();
        log(db, u.id, "inventory.updated", "material", m.id, `${m.name}: ${m.quantity} ${m.unit}${m.storage_location ? ` @ ${m.storage_location}` : ""}`);
      });
      return { ok: true, message: "Inventory updated." };
    });
  }

  async adminReports(viewer: Viewer): Promise<ReportData> {
    const db = await this.staffDb(viewer, true);
    const month = (iso: string) => iso.slice(0, 7);
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() - (5 - i));
      return d.toISOString().slice(0, 7);
    });
    const userMaterials = db.materials;
    return {
      listingsByMonth: months.map((mo) => ({ month: mo, count: userMaterials.filter((m) => month(m.created_at) === mo).length })),
      completedByMonth: months.map((mo) => ({ month: mo, count: db.reservations.filter((r) => r.collected_at && month(r.collected_at) === mo).length })),
      byCategory: Array.from(new Set(db.materials.map((m) => m.category))).map((category) => {
        const ids = new Set(db.materials.filter((m) => m.category === category).map((m) => m.id));
        const rs = db.reservations.filter((r) => ids.has(r.material_id));
        const collected = rs.filter((r) => r.status === "collected");
        return {
          category,
          listings: ids.size,
          reservations: rs.length,
          collected: collected.length,
          quantityCollected: collected.reduce((s, r) => s + r.quantity, 0),
        };
      }),
      totals: {
        listings: db.materials.length,
        reservations: db.reservations.length,
        collected: db.reservations.filter((r) => r.status === "collected").length,
        cancelled: db.reservations.filter((r) => r.status === "cancelled").length,
        expired: db.reservations.filter((r) => r.status === "expired").length,
      },
    };
  }

  async recentActivity(viewer: Viewer, limit = 30): Promise<ActivityLog[]> {
    const db = await this.staffDb(viewer);
    return [...db.activity]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit)
      .map((a) => ({ ...a, actor_name: a.actor_id ? db.users.find((u) => u.id === a.actor_id)?.full_name ?? null : "System" }));
  }
}
