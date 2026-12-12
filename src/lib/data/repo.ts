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
  ReportData,
  Reservation,
  ReservationStatus,
  Role,
  UserSummary,
} from "../types";
import type { MaterialInput } from "../validation";

/** The signed-in person, as resolved on the server. Never built from client input. */
export type Viewer = Pick<Profile, "id" | "role" | "is_suspended" | "full_name">;

export interface SignUpInput {
  full_name: string;
  email: string;
  password: string;
  department: string;
  year_of_study: string;
}

export interface LocationInput {
  name: string;
  description: string;
  location_details: string;
  opening_hours: string | null;
  is_active: boolean;
}

export interface ImageUpload {
  bytes: Uint8Array;
  contentType: string;
  ext: string;
}

export interface AdminMaterialFilters extends MaterialFilters {
  status?: MaterialStatus | "all";
}

/**
 * The OFF-CUT data layer. Two implementations exist:
 *  - SupabaseRepo: Postgres + RLS + security-definer functions (production)
 *  - DemoRepo: a JSON file on the server, clearly labelled demo mode
 * Both enforce the same rules on the server.
 */
export interface Repo {
  readonly mode: "demo" | "supabase";

  // ── Auth ────────────────────────────────────────────
  getCurrentProfile(): Promise<Profile | null>;
  /** The role is returned only to pick a landing page; access is always re-checked server-side. */
  signIn(email: string, password: string): Promise<ActionResult<{ role: Role }>>;
  signUp(input: SignUpInput): Promise<ActionResult<{ needsConfirmation: boolean }>>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<ActionResult>;
  updatePassword(viewer: Viewer, password: string): Promise<ActionResult>;
  updateProfile(viewer: Viewer, input: { full_name: string; department: string; year_of_study: string }): Promise<ActionResult>;

  // ── Settings & locations ────────────────────────────
  getSettings(): Promise<PlatformSettings>;
  updateSettings(viewer: Viewer, input: Omit<PlatformSettings, "updated_at">): Promise<ActionResult>;
  listLocations(opts?: { includeInactive?: boolean }): Promise<PickupLocation[]>;
  saveLocation(viewer: Viewer, input: LocationInput & { id?: string }): Promise<ActionResult<{ id: string }>>;
  deleteLocation(viewer: Viewer, id: string): Promise<ActionResult>;

  // ── Materials ───────────────────────────────────────
  listMaterials(filters: MaterialFilters): Promise<Material[]>;
  getMaterial(viewer: Viewer | null, id: string): Promise<Material | null>;
  listMaterialsByOwner(viewer: Viewer): Promise<Material[]>;
  uploadImage(viewer: Viewer, file: ImageUpload): Promise<string>;
  createMaterial(viewer: Viewer, input: MaterialInput, images: string[]): Promise<ActionResult<{ id: string }>>;
  updateMaterial(viewer: Viewer, id: string, input: MaterialInput, images: string[]): Promise<ActionResult>;
  setMaterialStatus(viewer: Viewer, id: string, status: MaterialStatus): Promise<ActionResult>;
  deleteMaterial(viewer: Viewer, id: string): Promise<ActionResult<{ archived: boolean }>>;

  // ── Reservations ────────────────────────────────────
  reserve(viewer: Viewer, materialId: string, quantity: number, note: string | null): Promise<ActionResult<{ id: string }>>;
  listReservations(viewer: Viewer, scope: "mine" | "incoming"): Promise<Reservation[]>;
  getReservation(viewer: Viewer, id: string): Promise<Reservation | null>;
  getPickupPass(viewer: Viewer, id: string): Promise<PickupPass | null>;
  confirmReservation(viewer: Viewer, id: string): Promise<ActionResult>;
  markReady(viewer: Viewer, id: string): Promise<ActionResult>;
  cancelReservation(viewer: Viewer, id: string, reason: string | null): Promise<ActionResult>;
  lookupPickup(viewer: Viewer, codeOrToken: { code?: string; token?: string }): Promise<ActionResult<Reservation>>;
  completePickup(viewer: Viewer, id: string): Promise<ActionResult>;
  expireOverdue(): Promise<number>;

  // ── Notifications ───────────────────────────────────
  listNotifications(viewer: Viewer, limit?: number): Promise<Notification[]>;
  unreadCount(viewer: Viewer): Promise<number>;
  markNotificationsRead(viewer: Viewer, ids: string[] | "all"): Promise<void>;

  // ── Station / admin ─────────────────────────────────
  adminStats(viewer: Viewer): Promise<AdminStats>;
  adminListMaterials(viewer: Viewer, filters: AdminMaterialFilters): Promise<Material[]>;
  adminListReservations(viewer: Viewer, status?: ReservationStatus | "active" | "all"): Promise<Reservation[]>;
  adminListUsers(viewer: Viewer): Promise<UserSummary[]>;
  adminSetSuspended(viewer: Viewer, userId: string, suspended: boolean): Promise<ActionResult>;
  adminSetRole(viewer: Viewer, userId: string, role: Role): Promise<ActionResult>;
  adminUpdateInventory(viewer: Viewer, id: string, input: { quantity: number; storage_location: string | null }): Promise<ActionResult>;
  adminReports(viewer: Viewer): Promise<ReportData>;
  recentActivity(viewer: Viewer, limit?: number): Promise<ActivityLog[]>;
}
