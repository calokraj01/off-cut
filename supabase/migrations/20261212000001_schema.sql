-- ════════════════════════════════════════════════════════════════════════
-- OFF-CUT — core schema
-- Tables, constraints, indexes and helper functions.
-- ════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ── Enums ─────────────────────────────────────────────────────────────────
create type public.user_role as enum ('student', 'station_admin', 'super_admin');
create type public.material_status as enum ('pending_review', 'available', 'reserved', 'unavailable', 'exchanged', 'archived', 'rejected');
create type public.material_condition as enum ('new', 'like-new', 'good', 'fair');
create type public.reservation_status as enum ('pending', 'confirmed', 'ready_for_pickup', 'collected', 'cancelled', 'expired');

-- ── Platform settings (single row) ──────────────────────────────────────
create table public.platform_settings (
  id boolean primary key default true check (id),
  require_listing_approval boolean not null default false,
  pickup_window_days integer not null default 3 check (pickup_window_days between 1 and 14),
  allowed_email_domains text[] not null default '{}',
  station_notice text check (char_length(station_notice) <= 280),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (true);

-- ── Profiles ────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 80),
  email text not null unique,
  department text not null default '' check (char_length(department) <= 80),
  year_of_study text not null default '' check (char_length(year_of_study) <= 40),
  role public.user_role not null default 'student',
  avatar_url text,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

-- ── Pickup locations (OFF-CUT Stations and drop points) ──────────────────
create table public.pickup_locations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 400),
  location_details text not null default '' check (char_length(location_details) <= 200),
  opening_hours text check (char_length(opening_hours) <= 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Immutable helper so keywords can be part of a generated search column.
create or replace function public.text_array_join(arr text[]) returns text
language sql immutable parallel safe
as $$ select coalesce(array_to_string(arr, ' '), '') $$;

-- ── Materials ───────────────────────────────────────────────────────────
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 3 and 80),
  category text not null check (category in ('paper-card', 'foam-boards', 'wood', 'plastic-acrylic', 'fabric-textiles', 'model-making', 'other')),
  description text not null check (char_length(description) between 10 and 1200),
  quantity integer not null check (quantity between 0 and 500),
  unit text not null check (unit in ('sheets', 'pieces', 'boards', 'metres', 'rolls', 'packs', 'bags', 'kg', 'items')),
  dimensions text check (char_length(dimensions) <= 80),
  condition public.material_condition not null,
  images text[] not null default '{}' check (cardinality(images) <= 4),
  pickup_location_id uuid not null references public.pickup_locations (id) on delete restrict,
  status public.material_status not null default 'available',
  available_until date,
  notes text check (char_length(notes) <= 400),
  keywords text[] not null default '{}' check (cardinality(keywords) <= 8),
  storage_location text check (char_length(storage_location) <= 60),
  is_sample boolean not null default false,
  search tsvector generated always as (
    to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, '') || ' ' || coalesce(dimensions, '') || ' ' || public.text_array_join(keywords))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index materials_status_idx on public.materials (status, created_at desc);
create index materials_category_idx on public.materials (category);
create index materials_owner_idx on public.materials (owner_id);
create index materials_location_idx on public.materials (pickup_location_id);
create index materials_search_idx on public.materials using gin (search);

-- ── Reservations ────────────────────────────────────────────────────────
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.materials (id) on delete restrict,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status public.reservation_status not null default 'pending',
  note text check (char_length(note) <= 300),
  pickup_code text unique check (pickup_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  qr_token text unique,
  reserved_at timestamptz not null default now(),
  confirmed_at timestamptz,
  ready_at timestamptz,
  pickup_deadline timestamptz,
  collected_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (char_length(cancel_reason) <= 300),
  constraint reservations_not_own check (requester_id <> owner_id)
);
create index reservations_requester_idx on public.reservations (requester_id, reserved_at desc);
create index reservations_owner_idx on public.reservations (owner_id, reserved_at desc);
create index reservations_material_idx on public.reservations (material_id);
create index reservations_status_idx on public.reservations (status, pickup_deadline);
-- One active reservation per student per material.
create unique index reservations_one_active_per_user
  on public.reservations (material_id, requester_id)
  where status in ('pending', 'confirmed', 'ready_for_pickup');

-- ── Notifications ───────────────────────────────────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'system',
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- ── Activity log ────────────────────────────────────────────────────────
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details text,
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id);

-- ════════════════════════════════════════════════════════════════════════
-- Helper functions
-- ════════════════════════════════════════════════════════════════════════

-- Role of the signed-in user, or null when signed out or suspended. Never trusts client input.
create or replace function public.current_app_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and not is_suspended
$$;

create or replace function public.is_active_user() returns boolean
language sql stable security definer set search_path = public
as $$ select public.current_app_role() is not null $$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() in ('station_admin', 'super_admin'), false) $$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.current_app_role() = 'super_admin', false) $$;

-- "Maya Raman" -> "Maya R." (what other students see)
create or replace function public.short_name(full_name text) returns text
language sql immutable
as $$
  select case
    when coalesce(trim(full_name), '') = '' then 'A student'
    when array_length(regexp_split_to_array(trim(full_name), '\s+'), 1) = 1 then trim(full_name)
    else split_part(trim(full_name), ' ', 1) || ' ' ||
         upper(left((regexp_split_to_array(trim(full_name), '\s+'))[array_length(regexp_split_to_array(trim(full_name), '\s+'), 1)], 1)) || '.'
  end
$$;

create or replace function public.log_activity(p_actor uuid, p_action text, p_entity_type text, p_entity_id uuid, p_details text)
returns void language sql security definer set search_path = public
as $$
  insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
  values (p_actor, p_action, p_entity_type, p_entity_id, p_details)
$$;

create or replace function public.notify(p_user uuid, p_title text, p_message text, p_type text, p_link text)
returns void language sql security definer set search_path = public
as $$
  insert into public.notifications (user_id, title, message, type, link)
  values (p_user, p_title, p_message, p_type, p_link)
$$;

-- Internal helpers are not callable from the API.
revoke execute on function public.log_activity(uuid, text, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

-- Public view of a profile: no email, shortened name.
create view public.public_profiles as
  select id, public.short_name(full_name) as display_name, nullif(department, '') as department
  from public.profiles;
grant select on public.public_profiles to anon, authenticated;

-- ── updated_at ──────────────────────────────────────────────────────────
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger locations_touch before update on public.pickup_locations for each row execute function public.touch_updated_at();
create trigger materials_touch before update on public.materials for each row execute function public.touch_updated_at();
