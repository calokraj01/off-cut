export type Role = "student" | "station_admin" | "super_admin";

export type MaterialStatus =
  | "pending_review"
  | "available"
  | "reserved"
  | "unavailable"
  | "exchanged"
  | "archived"
  | "rejected";

export type MaterialCondition = "new" | "like-new" | "good" | "fair";

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "ready_for_pickup"
  | "collected"
  | "cancelled"
  | "expired";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  department: string;
  year_of_study: string;
  role: Role;
  avatar_url: string | null;
  is_suspended: boolean;
  created_at: string;
}

/** What other students may see about a person: never email, never full surname. */
export interface PublicProfile {
  id: string;
  display_name: string;
  department: string | null;
}

export interface PickupLocation {
  id: string;
  name: string;
  description: string;
  location_details: string;
  opening_hours: string | null;
  is_active: boolean;
}

export interface Material {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  description: string;
  quantity: number;
  unit: string;
  dimensions: string | null;
  condition: MaterialCondition;
  images: string[];
  pickup_location_id: string;
  status: MaterialStatus;
  available_until: string | null;
  notes: string | null;
  keywords: string[];
  storage_location: string | null;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  pickup_location?: PickupLocation | null;
  owner?: PublicProfile | null;
  active_reservations?: number;
}

export interface Reservation {
  id: string;
  material_id: string;
  requester_id: string;
  owner_id: string;
  quantity: number;
  status: ReservationStatus;
  note: string | null;
  reserved_at: string;
  confirmed_at: string | null;
  ready_at: string | null;
  pickup_deadline: string | null;
  collected_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  material?: Pick<Material, "id" | "name" | "category" | "unit" | "images" | "dimensions" | "status" | "storage_location" | "is_sample"> & {
    pickup_location?: PickupLocation | null;
  };
  requester?: PublicProfile | null;
  owner?: PublicProfile | null;
}

export interface PickupPass {
  reservation_id: string;
  pickup_code: string;
  qr_token: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_id: string | null;
  actor_name?: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
}

export interface MaterialFilters {
  q?: string;
  category?: string;
  condition?: string;
  availability?: "available" | "all";
  location?: string;
  sort?: "newest" | "availability" | "oldest";
}

export interface AdminStats {
  totalListings: number;
  availableListings: number;
  pendingReview: number;
  activeReservations: number;
  pendingPickups: number;
  collectedReservations: number;
  students: number;
}

export interface ReportData {
  listingsByMonth: { month: string; count: number }[];
  completedByMonth: { month: string; count: number }[];
  byCategory: { category: string; listings: number; reservations: number; collected: number; quantityCollected: number }[];
  totals: { listings: number; reservations: number; collected: number; cancelled: number; expired: number };
}

export interface UserSummary extends Profile {
  listings: number;
  reservations: number;
  collected: number;
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export interface PlatformSettings {
  require_listing_approval: boolean;
  pickup_window_days: number;
  allowed_email_domains: string[];
  station_notice: string | null;
  updated_at: string;
}
