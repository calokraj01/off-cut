import "server-only";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ActivityLog,
  Material,
  Notification,
  PickupLocation,
  PlatformSettings,
  Profile,
  Reservation,
} from "../../types";
import { generatePickupCode, generateQrToken } from "../../codes";

/**
 * DEMO MODE STORAGE
 * A single JSON file on the server. Used only when Supabase is not configured.
 * On Vercel this lives in /tmp, which is per-instance and may be reset at any time.
 */

export type DemoUser = Profile & { password_hash: string };
export type DemoMaterial = Omit<Material, "pickup_location" | "owner" | "active_reservations">;
export type DemoReservation = Omit<Reservation, "material" | "requester" | "owner"> & {
  pickup_code: string | null;
  qr_token: string | null;
};

export interface DemoDB {
  version: number;
  secret: string;
  settings: PlatformSettings;
  users: DemoUser[];
  locations: PickupLocation[];
  materials: DemoMaterial[];
  reservations: DemoReservation[];
  notifications: Notification[];
  activity: ActivityLog[];
}

const DB_VERSION = 3;

export const DEMO_DATA_DIR =
  process.env.DEMO_DATA_DIR || (process.env.VERCEL ? "/tmp/offcut-demo" : path.join(process.cwd(), ".data"));
const DB_FILE = path.join(DEMO_DATA_DIR, "demo-db.json");
export const DEMO_UPLOAD_DIR = path.join(DEMO_DATA_DIR, "uploads");

export const DEMO_PASSWORD = "offcut-demo";
export const DEMO_ACCOUNTS = [
  { email: "maya@example.edu", label: "Student — Maya", role: "student" },
  { email: "theo@example.edu", label: "Student — Theo", role: "student" },
  { email: "station@example.edu", label: "Station admin", role: "station_admin" },
  { email: "admin@example.edu", label: "Super admin", role: "super_admin" },
] as const;

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(expected, actual);
}

// ── Seed ──────────────────────────────────────────────────────────────

function seed(): DemoDB {
  const now = Date.now();
  const ago = (days: number, hours = 0) => new Date(now - days * 86_400_000 - hours * 3_600_000).toISOString();
  const ahead = (days: number) => new Date(now + days * 86_400_000).toISOString();
  const pw = hashPassword(DEMO_PASSWORD);

  const user = (id: string, full_name: string, email: string, department: string, year: string, role: Profile["role"], created: string): DemoUser => ({
    id, full_name, email, department, year_of_study: year, role, avatar_url: null, is_suspended: false, created_at: created, password_hash: pw,
  });

  const maya = "00000000-0000-4000-8000-000000000001";
  const theo = "00000000-0000-4000-8000-000000000002";
  const ama = "00000000-0000-4000-8000-000000000003";
  const station = "00000000-0000-4000-8000-0000000000a1";
  const admin = "00000000-0000-4000-8000-0000000000a2";

  const users = [
    user(maya, "Maya Raman", "maya@example.edu", "Architecture", "Year 3", "student", ago(60)),
    user(theo, "Theo Lindqvist", "theo@example.edu", "Product Design", "Year 2", "student", ago(52)),
    user(ama, "Ama Owusu", "ama@example.edu", "Fashion and Textiles", "Year 1", "student", ago(40)),
    user(station, "Jordan Pike", "station@example.edu", "OFF-CUT Station", "Staff", "station_admin", ago(70)),
    user(admin, "Sam Okafor", "admin@example.edu", "OFF-CUT Team", "Staff", "super_admin", ago(70)),
  ];

  const stationMain = "10000000-0000-4000-8000-000000000001";
  const workshop = "10000000-0000-4000-8000-000000000002";
  const library = "10000000-0000-4000-8000-000000000003";
  const locations: PickupLocation[] = [
    {
      id: stationMain,
      name: "OFF-CUT Station — Studio Block",
      description: "The main station. Drop-offs are sorted onto labelled shelves by category; reserved items wait in the pickup rack.",
      location_details: "Ground floor, beside the model workshop entrance (demo location).",
      opening_hours: "Mon–Fri, 10:00–17:00",
      is_active: true,
    },
    {
      id: workshop,
      name: "Model Workshop Drop Point",
      description: "A smaller drop point for timber and acrylic offcuts straight from the workshop.",
      location_details: "Workshop reception desk (demo location).",
      opening_hours: "Mon–Thu, 12:00–16:00",
      is_active: true,
    },
    {
      id: library,
      name: "Library Foyer Shelf",
      description: "A self-serve shelf for paper and card. Currently paused while the foyer is rearranged.",
      location_details: "Library ground floor, next to the print room (demo location).",
      opening_hours: null,
      is_active: false,
    },
  ];

  let n = 0;
  const mat = (
    owner_id: string,
    name: string,
    category: string,
    description: string,
    quantity: number,
    unit: string,
    dimensions: string | null,
    condition: Material["condition"],
    pickup_location_id: string,
    created: string,
    extra: Partial<DemoMaterial> = {},
  ): DemoMaterial => {
    n += 1;
    return {
      id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
      owner_id, name, category, description, quantity, unit, dimensions, condition,
      images: [], pickup_location_id, status: "available", available_until: null, notes: null,
      keywords: [], storage_location: null, is_sample: true, created_at: created, updated_at: created,
      ...extra,
    };
  };

  const materials: DemoMaterial[] = [
    mat(maya, "5 mm foam board, white", "foam-boards", "Leftover from a site model. Clean white faces, no pin holes. A couple of sheets have one cut edge but are still full A1.", 4, "sheets", "A1 · 594 × 841 mm · 5 mm", "like-new", stationMain, ago(1, 3), { keywords: ["foam board", "foamcore", "5mm", "white"], storage_location: "Shelf B2" }),
    mat(theo, "Corrugated cardboard sheets", "foam-boards", "Flattened, single-wall corrugated board from a packaging prototype. Good for massing models and mock-ups.", 15, "sheets", "approx. 1000 × 700 mm", "good", stationMain, ago(2), { keywords: ["cardboard", "corrugated", "packaging"], storage_location: "Floor bay 1" }),
    mat(theo, "Clear acrylic offcuts, 3 mm", "plastic-acrylic", "Laser-cutting offcuts, protective film still on most pieces. Mixed rectangles and strips.", 17, "pieces", "50–300 mm sides · 3 mm thick", "good", workshop, ago(3), { keywords: ["acrylic", "perspex", "clear", "laser"], notes: "Some pieces have curved cut-outs from the original nest." }),
    mat(maya, "Balsa strips, 3 × 3 mm", "wood", "Unopened bundle bought for a structure exercise that changed brief. Straight and clean.", 40, "pieces", "3 × 3 × 914 mm", "new", stationMain, ago(4), { keywords: ["balsa", "strip", "stick"], storage_location: "Shelf D1" }),
    mat(ama, "Off-white mount board, 1.4 mm", "paper-card", "Mount board left over from a portfolio review. Smooth face, no marks.", 3, "sheets", "A2 · 420 × 594 mm", "like-new", stationMain, ago(5), { keywords: ["mount board", "mountboard", "card"], storage_location: "Shelf A1" }),
    mat(ama, "Cotton fabric scraps, mixed colours", "fabric-textiles", "Two bags of cotton poplin and calico scraps, sorted roughly by colour. Good for toiles, samples and texture studies.", 2, "bags", "20–60 cm pieces", "good", stationMain, ago(6), { keywords: ["cotton", "calico", "scraps", "textile"], storage_location: "Bin F3" }),
    mat(maya, "Scale figures, 1:100", "model-making", "Pack of white plastic people for architectural models. About 30 left, some already cut from the sprue.", 1, "packs", "1:100 scale", "like-new", stationMain, ago(7), { keywords: ["scale figures", "people", "1:100", "model"] }),
    mat(theo, "Tracing paper roll", "paper-card", "Partly used roll of 90 gsm tracing paper. Roughly 12 m left.", 1, "rolls", "420 mm wide · ~12 m", "good", library, ago(8), { keywords: ["tracing paper", "roll", "sketch"] }),
    mat(ama, "Basswood strips, 2 × 6 mm", "wood", "Straight-grained basswood strips, never used. Ideal for furniture models and frames.", 18, "pieces", "2 × 6 × 600 mm", "new", workshop, ago(9), { keywords: ["basswood", "limewood", "strip"] }),
    mat(maya, "Greyboard, 2 mm", "foam-boards", "Dense grey board. Some sheets have pencil lines and a few dents on the edges, all flat.", 8, "sheets", "A1 · 594 × 841 mm · 2 mm", "fair", stationMain, ago(11), { keywords: ["greyboard", "chipboard", "grey"], storage_location: "Shelf B4" }),
    mat(theo, "Wool felt sheets", "fabric-textiles", "Assorted colours of 2 mm wool-blend felt. Unused.", 10, "sheets", "A4 · 2 mm", "new", stationMain, ago(13), { keywords: ["felt", "wool", "colour"] }),
    mat(ama, "Cork sheets, 3 mm", "other", "Natural cork sheets, one has a corner cut off.", 3, "sheets", "300 × 450 × 3 mm", "good", stationMain, ago(15), { keywords: ["cork", "natural", "pinboard"] }),
    mat(maya, "Black foam board, 5 mm", "foam-boards", "Black foam board left after a presentation. Both sheets are currently reserved.", 0, "sheets", "A2 · 420 × 594 mm · 5 mm", "like-new", stationMain, ago(3, 6), { status: "reserved", keywords: ["foam board", "black", "5mm"] }),
    mat(theo, "PET sheet offcuts, 0.5 mm", "plastic-acrylic", "Thin clear PET from vacuum-forming tests. Flexible, scratches easily.", 12, "pieces", "A4 and smaller", "fair", workshop, ago(0, 5), { status: "pending_review", keywords: ["pet", "plastic", "sheet"] }),
  ];

  const byName = (s: string) => materials.find((m) => m.name.startsWith(s))!.id;

  const res = (
    id: string,
    material_id: string,
    requester_id: string,
    owner_id: string,
    quantity: number,
    status: DemoReservation["status"],
    reserved: string,
    extra: Partial<DemoReservation> = {},
  ): DemoReservation => ({
    id, material_id, requester_id, owner_id, quantity, status, note: null,
    reserved_at: reserved, confirmed_at: null, ready_at: null, pickup_deadline: null,
    collected_at: null, cancelled_at: null, cancel_reason: null, pickup_code: null, qr_token: null,
    ...extra,
  });

  const reservations: DemoReservation[] = [
    res("30000000-0000-4000-8000-000000000001", byName("5 mm foam board"), theo, maya, 2, "confirmed", ago(0, 20), {
      confirmed_at: ago(0, 18), pickup_deadline: ahead(2), pickup_code: generatePickupCode(), qr_token: generateQrToken(), note: "For a lamp prototype base.",
    }),
    res("30000000-0000-4000-8000-000000000002", byName("Black foam board"), ama, maya, 2, "ready_for_pickup", ago(1, 4), {
      confirmed_at: ago(1, 2), ready_at: ago(0, 22), pickup_deadline: ahead(2), pickup_code: generatePickupCode(), qr_token: generateQrToken(),
    }),
    res("30000000-0000-4000-8000-000000000003", byName("Clear acrylic"), maya, theo, 5, "pending", ago(0, 2), { note: "Need a few pieces for window glazing on a 1:50 model." }),
    res("30000000-0000-4000-8000-000000000004", byName("Off-white mount board"), maya, ama, 1, "collected", ago(4), {
      confirmed_at: ago(4), ready_at: ago(3, 20), pickup_deadline: ago(1), collected_at: ago(3, 2), pickup_code: generatePickupCode(), qr_token: generateQrToken(),
    }),
    res("30000000-0000-4000-8000-000000000005", byName("Cotton fabric"), theo, ama, 1, "cancelled", ago(5), { cancelled_at: ago(4, 12), cancel_reason: "Found what I needed in the studio." }),
  ];

  const note = (user_id: string, title: string, message: string, type: string, link: string | null, created: string, is_read = false): Notification => ({
    id: randomUUID(), user_id, title, message, type, link, is_read, created_at: created,
  });
  const notifications: Notification[] = [
    note(maya, "New reservation request", "Theo L. reserved 2 sheets of “5 mm foam board, white”.", "reservation", `/reservations/${reservations[0].id}`, ago(0, 20), true),
    note(theo, "Reservation confirmed", "Your reservation for “5 mm foam board, white” is confirmed. Your pickup code is ready.", "reservation", `/reservations/${reservations[0].id}`, ago(0, 18)),
    note(ama, "Ready for pickup", "“Black foam board, 5 mm” is waiting in the pickup rack at OFF-CUT Station — Studio Block.", "pickup", `/reservations/${reservations[1].id}`, ago(0, 22)),
    note(theo, "New reservation request", "Maya R. would like 5 pieces of “Clear acrylic offcuts, 3 mm”.", "reservation", `/reservations/${reservations[2].id}`, ago(0, 2)),
    note(maya, "Welcome to OFF-CUT", "This is a demo account with sample data. Try reserving something or listing your leftovers.", "system", "/dashboard", ago(60), true),
  ];

  const log = (actor_id: string | null, action: string, entity_type: string, entity_id: string | null, details: string | null, created: string): ActivityLog => ({
    id: randomUUID(), actor_id, action, entity_type, entity_id, details, created_at: created,
  });
  const activity: ActivityLog[] = [
    ...materials.map((m) => log(m.owner_id, "material.created", "material", m.id, m.name, m.created_at)),
    ...reservations.map((r) => log(r.requester_id, "reservation.created", "reservation", r.id, `${r.quantity} × ${materials.find((m) => m.id === r.material_id)?.name}`, r.reserved_at)),
    log(station, "pickup.completed", "reservation", reservations[3].id, "Mount board handed over", reservations[3].collected_at!),
  ];

  return {
    version: DB_VERSION,
    secret: randomBytes(32).toString("hex"),
    settings: {
      require_listing_approval: false,
      pickup_window_days: 3,
      allowed_email_domains: [],
      station_notice: "Demo mode: the station, people and listings shown here are sample data.",
      updated_at: new Date(now).toISOString(),
    },
    users,
    locations,
    materials,
    reservations,
    notifications,
    activity,
  };
}

// ── Load / save with an in-process lock ─────────────────────────────────

let cache: DemoDB | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<DemoDB> {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(await readFile(DB_FILE, "utf8")) as DemoDB;
    if (parsed.version === DB_VERSION) {
      cache = parsed;
      return parsed;
    }
  } catch {
    // missing or unreadable: reseed below
  }
  cache = seed();
  await persist(cache);
  return cache;
}

async function persist(db: DemoDB) {
  await mkdir(DEMO_DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(db, null, 1));
  await rename(tmp, DB_FILE);
}

/** Read-only snapshot. */
export async function readDb(): Promise<DemoDB> {
  await queue;
  return load();
}

/**
 * Serialised read-modify-write. Every mutation runs one at a time, which is what makes
 * quantity checks in demo mode safe against simultaneous reservations.
 * If fn throws, nothing is saved.
 */
export function mutateDb<T>(fn: (db: DemoDB) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = await load();
    const draft = structuredClone(db);
    const result = await fn(draft);
    await persist(draft);
    cache = draft;
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function resetDemoDb(): Promise<void> {
  await mutateDb((db) => {
    Object.assign(db, seed());
  });
}
