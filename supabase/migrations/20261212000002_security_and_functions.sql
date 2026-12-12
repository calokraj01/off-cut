-- ════════════════════════════════════════════════════════════════════════
-- OFF-CUT — auth hooks, guard triggers, Row Level Security, RPC functions
--
-- Rules of thumb:
--  * Students never write reservations directly; every reservation change goes
--    through a SECURITY DEFINER function that checks auth.uid() and the role.
--  * Guard triggers stop students from changing columns they don't own
--    (role, suspension, owner, sample flag, station-only fields, review status).
--  * Functions set the transaction-local flag `offcut.system` so guard triggers
--    know a change is coming from trusted database code. Clients cannot set it.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.in_system_context() returns boolean
language sql stable
as $$
  select coalesce(current_setting('offcut.system', true), '') = 'on'
      or current_user not in ('authenticated', 'anon')
$$;

-- ── New user → profile (with optional email-domain restriction) ─────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_domains text[];
  v_domain text := lower(split_part(new.email, '@', 2));
begin
  select allowed_email_domains into v_domains from public.platform_settings where id;
  if coalesce(array_length(v_domains, 1), 0) > 0 and not exists (
    select 1 from unnest(v_domains) d where v_domain = lower(d) or v_domain like '%.' || lower(d)
  ) then
    raise exception 'Please register with your university email address.' using errcode = 'P0001';
  end if;

  insert into public.profiles (id, full_name, email, department, year_of_study)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    left(coalesce(new.raw_user_meta_data ->> 'department', ''), 80),
    left(coalesce(new.raw_user_meta_data ->> 'year_of_study', ''), 40)
  );
  perform public.notify(new.id, 'Welcome to OFF-CUT',
    'Find what you need, list what you don’t. Start by exploring materials or listing your leftovers.', 'system', '/explore');
  perform public.log_activity(new.id, 'user.registered', 'profile', new.id, null);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  perform set_config('offcut.system', 'on', true);
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ── Profile guard ───────────────────────────────────────────────────────
create or replace function public.profiles_guard() returns trigger
language plpgsql
as $$
begin
  if public.in_system_context() then return new; end if;
  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;
  if not public.is_super_admin() then
    new.role := old.role;
    new.is_suspended := old.is_suspended;
  elsif new.id = auth.uid() and (new.role is distinct from old.role or new.is_suspended is distinct from old.is_suspended) then
    raise exception 'You can’t change your own role or suspension.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- ── Material guard ──────────────────────────────────────────────────────
create or replace function public.materials_guard() returns trigger
language plpgsql
as $$
declare
  v_staff boolean := public.is_staff();
  v_active_res boolean;
  v_require_review boolean;
begin
  if public.in_system_context() then return new; end if;

  if not public.is_active_user() then
    raise exception 'Your account is not active.' using errcode = 'P0001';
  end if;

  if tg_op = 'INSERT' then
    if not v_staff and new.owner_id <> auth.uid() then
      raise exception 'You can only list materials as yourself.' using errcode = 'P0001';
    end if;
    select require_listing_approval into v_require_review from public.platform_settings where id;
    new.status := case when v_require_review then 'pending_review' else 'available' end;
    new.is_sample := case when v_staff then new.is_sample else false end;
    new.storage_location := case when v_staff then new.storage_location else null end;
    if new.quantity < 1 then
      raise exception 'Quantity must be at least 1.' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.pickup_locations where id = new.pickup_location_id and is_active) then
      raise exception 'Choose an open pickup location.' using errcode = 'P0001';
    end if;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  -- UPDATE
  new.id := old.id;
  new.owner_id := old.owner_id;
  new.created_at := old.created_at;
  if not v_staff then
    new.is_sample := old.is_sample;
    new.storage_location := old.storage_location;
    if old.status in ('archived', 'rejected') then
      raise exception 'This listing can no longer be edited.' using errcode = 'P0001';
    end if;
  end if;

  if new.pickup_location_id is distinct from old.pickup_location_id
     and not exists (select 1 from public.pickup_locations where id = new.pickup_location_id and is_active) then
    raise exception 'Choose an open pickup location.' using errcode = 'P0001';
  end if;

  select exists (
    select 1 from public.reservations
    where material_id = old.id and status in ('pending', 'confirmed', 'ready_for_pickup')
  ) into v_active_res;

  if new.status is distinct from old.status then
    if not v_staff then
      if new.status not in ('available', 'unavailable', 'archived') then
        raise exception 'That status can only be set by station staff.' using errcode = 'P0001';
      end if;
      if old.status in ('pending_review', 'rejected') then
        raise exception 'This listing is waiting for, or failed, station review.' using errcode = 'P0001';
      end if;
    end if;
    if new.status in ('archived', 'rejected') and v_active_res then
      raise exception 'This listing has active reservations. Cancel or complete them first.' using errcode = 'P0001';
    end if;
    if new.status = 'available' and new.quantity = 0 then
      raise exception 'Add quantity before marking this available.' using errcode = 'P0001';
    end if;
  else
    -- keep status consistent with quantity edits
    if new.quantity > 0 and new.status in ('reserved', 'exchanged') then
      new.status := 'available';
    elsif new.quantity = 0 and new.status = 'available' then
      new.status := case when v_active_res then 'reserved' else 'unavailable' end;
    end if;
  end if;
  return new;
end $$;

create trigger materials_guard before insert or update on public.materials
  for each row execute function public.materials_guard();

-- Activity + notifications for user-initiated material changes
create or replace function public.materials_audit() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_staff boolean := public.is_staff();
begin
  if coalesce(current_setting('offcut.system', true), '') = 'on' or v_actor is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    perform public.log_activity(v_actor, 'material.created', 'material', new.id, new.name);
    if new.status = 'pending_review' then
      perform public.notify(new.owner_id, 'Listing submitted',
        format('“%s” will appear once the station team has reviewed it.', new.name), 'listing', '/materials/' || new.id);
    end if;
  elsif tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      perform public.log_activity(v_actor, 'material.' || new.status, 'material', new.id, new.name);
      if v_staff and v_actor <> new.owner_id then
        if old.status = 'pending_review' and new.status = 'available' then
          perform public.notify(new.owner_id, 'Listing approved', format('“%s” is now visible to everyone.', new.name), 'listing', '/materials/' || new.id);
        elsif new.status = 'rejected' then
          perform public.notify(new.owner_id, 'Listing not approved',
            format('The station team did not approve “%s”. Check the listing guidelines and try again.', new.name), 'listing', '/materials/' || new.id);
        elsif new.status = 'archived' then
          perform public.notify(new.owner_id, 'Listing archived', format('The station team archived “%s”.', new.name), 'listing', '/materials/' || new.id);
        end if;
      end if;
    elsif v_staff and (new.quantity <> old.quantity or new.storage_location is distinct from old.storage_location) then
      perform public.log_activity(v_actor, 'inventory.updated', 'material', new.id,
        format('%s: %s %s%s', new.name, new.quantity, new.unit, coalesce(' @ ' || new.storage_location, '')));
    else
      perform public.log_activity(v_actor, 'material.updated', 'material', new.id, new.name);
    end if;
  elsif tg_op = 'DELETE' then
    perform public.log_activity(v_actor, 'material.deleted', 'material', null, old.name);
  end if;
  return coalesce(new, old);
end $$;

create trigger materials_audit after insert or update or delete on public.materials
  for each row execute function public.materials_audit();

create or replace function public.locations_audit() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null then
    perform public.log_activity(auth.uid(), 'location.' || case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end, 'pickup_location',
      case when tg_op = 'DELETE' then null else new.id end, coalesce(new.name, old.name));
  end if;
  return coalesce(new, old);
end $$;

create trigger locations_audit after insert or update or delete on public.pickup_locations
  for each row execute function public.locations_audit();

create or replace function public.settings_touch() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  new.updated_at := now();
  new.allowed_email_domains := array(
    select distinct lower(regexp_replace(trim(d), '^@', '')) from unnest(new.allowed_email_domains) d where trim(d) <> ''
  );
  perform public.log_activity(auth.uid(), 'settings.updated', 'settings', null, null);
  return new;
end $$;

create trigger settings_touch before update on public.platform_settings
  for each row execute function public.settings_touch();

-- ════════════════════════════════════════════════════════════════════════
-- Row Level Security
-- ════════════════════════════════════════════════════════════════════════
alter table public.platform_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.pickup_locations enable row level security;
alter table public.materials enable row level security;
alter table public.reservations enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- settings
create policy "settings readable by everyone" on public.platform_settings for select using (true);
create policy "settings editable by super admins" on public.platform_settings for update
  using (public.is_super_admin()) with check (public.is_super_admin());

-- profiles: you and station staff can read; you (or a super admin) can update
create policy "read own profile or staff" on public.profiles for select
  using (id = auth.uid() or public.is_staff());
create policy "update own profile" on public.profiles for update
  using (id = auth.uid() and public.is_active_user()) with check (id = auth.uid());
create policy "super admins update profiles" on public.profiles for update
  using (public.is_super_admin()) with check (public.is_super_admin());

-- pickup locations
create policy "active locations are public" on public.pickup_locations for select
  using (is_active or public.is_staff());
create policy "staff update locations" on public.pickup_locations for update
  using (public.is_staff()) with check (public.is_staff());
create policy "super admins add locations" on public.pickup_locations for insert
  with check (public.is_super_admin());
create policy "super admins delete locations" on public.pickup_locations for delete
  using (public.is_super_admin());

-- materials
create policy "public listings are visible" on public.materials for select
  using (status in ('available', 'reserved', 'unavailable') or owner_id = auth.uid() or public.is_staff());
create policy "students create own listings" on public.materials for insert
  with check (owner_id = auth.uid() and public.is_active_user());
create policy "owners update own listings" on public.materials for update
  using (owner_id = auth.uid() and public.is_active_user()) with check (owner_id = auth.uid());
create policy "staff update any listing" on public.materials for update
  using (public.is_staff()) with check (public.is_staff());
create policy "owners or staff delete listings" on public.materials for delete
  using ((owner_id = auth.uid() and public.is_active_user()) or public.is_staff());

-- reservations: read-only through RLS; all writes go through functions below
create policy "parties and staff read reservations" on public.reservations for select
  using (requester_id = auth.uid() or owner_id = auth.uid() or public.is_staff());

revoke all on public.reservations from anon, authenticated;
-- pickup_code and qr_token are deliberately NOT granted: use get_pickup_pass().
grant select (id, material_id, requester_id, owner_id, quantity, status, note, reserved_at, confirmed_at,
  ready_at, pickup_deadline, collected_at, cancelled_at, cancel_reason) on public.reservations to authenticated;

-- notifications: own only; may only flip is_read
create policy "read own notifications" on public.notifications for select using (user_id = auth.uid());
create policy "mark own notifications read" on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

-- activity: staff only, read-only
create policy "staff read activity" on public.activity_logs for select using (public.is_staff());
revoke insert, update, delete on public.activity_logs from anon, authenticated;

revoke insert, delete on public.profiles from anon, authenticated;
revoke insert, delete on public.platform_settings from anon, authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- Reservation & pickup functions
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.random_pickup_code() returns text
language plpgsql volatile set search_path = public, extensions
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);
  out text := '';
begin
  for i in 0..5 loop
    out := out || substr(alphabet, 1 + (get_byte(bytes, i) % 31), 1);
  end loop;
  return out;
end $$;
revoke execute on function public.random_pickup_code() from public, anon, authenticated;

create or replace function public.release_reservation(r public.reservations, p_status public.reservation_status, p_reason text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  update public.reservations
     set status = p_status, cancelled_at = now(), cancel_reason = p_reason
   where id = r.id;
  update public.materials
     set quantity = quantity + r.quantity,
         status = case when status in ('reserved', 'exchanged') then 'available' else status end
   where id = r.material_id;
end $$;
revoke execute on function public.release_reservation(public.reservations, public.reservation_status, text) from public, anon, authenticated;

create or replace function public.expire_overdue_reservations() returns integer
language plpgsql security definer set search_path = public
as $$
declare
  r public.reservations;
  v_name text;
  n integer := 0;
begin
  perform set_config('offcut.system', 'on', true);
  for r in
    select * from public.reservations
     where status in ('pending', 'confirmed', 'ready_for_pickup') and pickup_deadline < now()
     for update skip locked
  loop
    perform public.release_reservation(r, 'expired', null);
    select name into v_name from public.materials where id = r.material_id;
    perform public.notify(r.requester_id, 'Reservation expired',
      format('Your reservation for “%s” passed its pickup deadline and was released.', v_name), 'reservation', '/reservations/' || r.id);
    perform public.log_activity(null, 'reservation.expired', 'reservation', r.id, v_name);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.reserve_material(p_material_id uuid, p_quantity integer, p_note text default null)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  m public.materials;
  v_id uuid;
  v_window integer;
begin
  if v_uid is null or not public.is_active_user() then
    raise exception 'You need an active account to reserve materials.' using errcode = 'P0001';
  end if;
  perform set_config('offcut.system', 'on', true);
  perform public.expire_overdue_reservations();

  -- Row lock: simultaneous reservations for the same material queue here.
  select * into m from public.materials where id = p_material_id for update;
  if not found or m.status not in ('available', 'reserved', 'unavailable') then
    raise exception 'This material is no longer listed.' using errcode = 'P0001';
  end if;
  if m.owner_id = v_uid then
    raise exception 'You can’t reserve your own listing.' using errcode = 'P0001';
  end if;
  if m.status <> 'available' or m.quantity < 1 then
    raise exception 'This material isn’t available to reserve right now.' using errcode = 'P0001';
  end if;
  if m.available_until is not null and m.available_until < current_date then
    raise exception 'This listing’s availability window has ended.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.pickup_locations where id = m.pickup_location_id and is_active) then
    raise exception 'Its pickup point is closed at the moment, so it can’t be reserved.' using errcode = 'P0001';
  end if;
  if p_quantity is null or p_quantity < 1 then
    raise exception 'Reserve at least 1.' using errcode = 'P0001';
  end if;
  if p_quantity > m.quantity then
    raise exception 'Only % % left — reduce the quantity.', m.quantity, m.unit using errcode = 'P0001';
  end if;
  if exists (select 1 from public.reservations where material_id = m.id and requester_id = v_uid
             and status in ('pending', 'confirmed', 'ready_for_pickup')) then
    raise exception 'You already have an active reservation for this material.' using errcode = 'P0001';
  end if;

  select pickup_window_days into v_window from public.platform_settings where id;

  insert into public.reservations (material_id, requester_id, owner_id, quantity, note, pickup_deadline)
  values (m.id, v_uid, m.owner_id, p_quantity, nullif(left(trim(coalesce(p_note, '')), 300), ''), now() + make_interval(days => v_window))
  returning id into v_id;

  update public.materials
     set quantity = quantity - p_quantity,
         status = case when quantity - p_quantity = 0 then 'reserved' else status end
   where id = m.id;

  perform public.notify(m.owner_id, 'New reservation request',
    format('%s would like %s %s of “%s”.', (select public.short_name(full_name) from public.profiles where id = v_uid), p_quantity, m.unit, m.name),
    'reservation', '/reservations/' || v_id);
  perform public.log_activity(v_uid, 'reservation.created', 'reservation', v_id, format('%s × %s', p_quantity, m.name));
  return v_id;
end $$;

create or replace function public.confirm_reservation(p_id uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  r public.reservations;
  v_code text;
  v_window integer;
  v_name text;
begin
  if not public.is_active_user() then raise exception 'Sign in to continue.' using errcode = 'P0001'; end if;
  perform set_config('offcut.system', 'on', true);
  perform public.expire_overdue_reservations();
  select * into r from public.reservations where id = p_id for update;
  if not found then raise exception 'Reservation not found.' using errcode = 'P0001'; end if;
  if r.owner_id <> auth.uid() and not public.is_staff() then
    raise exception 'Only the listing owner or station staff can confirm this.' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'This reservation is already %.', replace(r.status::text, '_', ' ') using errcode = 'P0001';
  end if;

  loop
    v_code := public.random_pickup_code();
    exit when not exists (select 1 from public.reservations where pickup_code = v_code);
  end loop;
  select pickup_window_days into v_window from public.platform_settings where id;

  update public.reservations
     set status = 'confirmed', confirmed_at = now(), pickup_code = v_code,
         qr_token = rtrim(translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_'), '='),
         pickup_deadline = now() + make_interval(days => v_window)
   where id = r.id;

  select name into v_name from public.materials where id = r.material_id;
  perform public.notify(r.requester_id, 'Reservation confirmed',
    format('Your reservation for “%s” is confirmed. Your pickup code is ready.', v_name), 'reservation', '/reservations/' || r.id);
  perform public.log_activity(auth.uid(), 'reservation.confirmed', 'reservation', r.id, v_name);
end $$;

create or replace function public.mark_reservation_ready(p_id uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  r public.reservations;
  v_name text;
  v_loc text;
begin
  if not public.is_staff() then raise exception 'Only station staff can mark items ready for pickup.' using errcode = 'P0001'; end if;
  perform set_config('offcut.system', 'on', true);
  select * into r from public.reservations where id = p_id for update;
  if not found then raise exception 'Reservation not found.' using errcode = 'P0001'; end if;
  if r.status <> 'confirmed' then raise exception 'Only confirmed reservations can be marked ready.' using errcode = 'P0001'; end if;
  update public.reservations set status = 'ready_for_pickup', ready_at = now() where id = r.id;
  select m.name, l.name into v_name, v_loc from public.materials m join public.pickup_locations l on l.id = m.pickup_location_id where m.id = r.material_id;
  perform public.notify(r.requester_id, 'Ready for pickup',
    format('“%s” is waiting in the pickup rack at %s.', v_name, v_loc), 'pickup', '/reservations/' || r.id);
  perform public.log_activity(auth.uid(), 'reservation.ready', 'reservation', r.id, v_name);
end $$;

create or replace function public.cancel_reservation(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public
as $$
declare
  r public.reservations;
  v_uid uuid := auth.uid();
  v_name text;
  v_msg text;
  v_reason text := nullif(left(trim(coalesce(p_reason, '')), 300), '');
begin
  if not public.is_active_user() then raise exception 'Sign in to continue.' using errcode = 'P0001'; end if;
  perform set_config('offcut.system', 'on', true);
  select * into r from public.reservations where id = p_id for update;
  if not found then raise exception 'Reservation not found.' using errcode = 'P0001'; end if;
  if r.requester_id <> v_uid and r.owner_id <> v_uid and not public.is_staff() then
    raise exception 'You can’t cancel this reservation.' using errcode = 'P0001';
  end if;
  if r.status not in ('pending', 'confirmed', 'ready_for_pickup') then
    raise exception 'Only active reservations can be cancelled.' using errcode = 'P0001';
  end if;
  perform public.release_reservation(r, 'cancelled', v_reason);
  select name into v_name from public.materials where id = r.material_id;
  v_msg := format('The reservation for “%s” was cancelled%s', v_name, coalesce(': ' || v_reason, '.'));
  if v_uid <> r.requester_id then perform public.notify(r.requester_id, 'Reservation cancelled', v_msg, 'reservation', '/reservations/' || r.id); end if;
  if v_uid <> r.owner_id then perform public.notify(r.owner_id, 'Reservation cancelled', v_msg, 'reservation', '/reservations/' || r.id); end if;
  perform public.log_activity(v_uid, 'reservation.cancelled', 'reservation', r.id, v_name);
end $$;

-- Only the student who reserved can see their own pickup code.
create or replace function public.get_pickup_pass(p_id uuid)
returns table (reservation_id uuid, pickup_code text, qr_token text)
language sql stable security definer set search_path = public
as $$
  select id, pickup_code, qr_token from public.reservations
   where id = p_id and requester_id = auth.uid() and public.is_active_user()
     and status in ('confirmed', 'ready_for_pickup') and pickup_code is not null
$$;

-- Station staff look up a reservation by short code or QR token.
create or replace function public.lookup_pickup(p_code text default null, p_token text default null) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_staff() then raise exception 'Only station staff can verify pickups.' using errcode = 'P0001'; end if;
  perform public.expire_overdue_reservations();
  if p_token is not null and p_token <> '' then
    select id into v_id from public.reservations where qr_token = p_token;
  else
    select id into v_id from public.reservations where pickup_code = upper(regexp_replace(coalesce(p_code, ''), '^OC-?', '', 'i'));
  end if;
  if v_id is null then raise exception 'No reservation matches that code.' using errcode = 'P0001'; end if;
  perform public.log_activity(auth.uid(), 'pickup.verified', 'reservation', v_id, null);
  return v_id;
end $$;

create or replace function public.complete_pickup(p_id uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare
  r public.reservations;
  m public.materials;
begin
  if not public.is_staff() then raise exception 'Only station staff can complete pickups.' using errcode = 'P0001'; end if;
  perform set_config('offcut.system', 'on', true);
  perform public.expire_overdue_reservations();
  select * into r from public.reservations where id = p_id for update;
  if not found then raise exception 'Reservation not found.' using errcode = 'P0001'; end if;
  if r.status = 'collected' then raise exception 'This pickup was already completed.' using errcode = 'P0001'; end if;
  if r.status not in ('confirmed', 'ready_for_pickup') then
    raise exception 'This reservation is % and can’t be collected.', replace(r.status::text, '_', ' ') using errcode = 'P0001';
  end if;

  update public.reservations set status = 'collected', collected_at = now() where id = r.id;
  select * into m from public.materials where id = r.material_id for update;
  if m.quantity = 0 and not exists (
    select 1 from public.reservations where material_id = m.id and status in ('pending', 'confirmed', 'ready_for_pickup')
  ) then
    update public.materials set status = 'exchanged' where id = m.id;
  end if;

  perform public.notify(r.requester_id, 'Collected — enjoy making',
    format('You collected “%s”. When you’re done, pass on what’s left.', m.name), 'pickup', '/reservations/' || r.id);
  perform public.notify(r.owner_id, 'Your material found a new home',
    format('“%s” (%s %s) was collected from the station.', m.name, r.quantity, m.unit), 'pickup', '/materials/' || m.id);
  perform public.log_activity(auth.uid(), 'pickup.completed', 'reservation', r.id, m.name);
end $$;

-- Super admins: change role / suspension (cannot target themselves).
create or replace function public.admin_set_user(p_user uuid, p_role public.user_role default null, p_suspended boolean default null)
returns void language plpgsql security definer set search_path = public
as $$
declare
  v_name text;
begin
  if not public.is_super_admin() then raise exception 'Only super admins can manage users.' using errcode = 'P0001'; end if;
  if p_user = auth.uid() then raise exception 'You can’t change your own role or suspension.' using errcode = 'P0001'; end if;
  perform set_config('offcut.system', 'on', true);
  update public.profiles
     set role = coalesce(p_role, role), is_suspended = coalesce(p_suspended, is_suspended)
   where id = p_user
  returning full_name into v_name;
  if v_name is null then raise exception 'User not found.' using errcode = 'P0001'; end if;
  if p_role is not null then
    perform public.log_activity(auth.uid(), 'user.role_changed', 'profile', p_user, v_name || ' → ' || p_role);
  end if;
  if p_suspended is not null then
    perform public.log_activity(auth.uid(), case when p_suspended then 'user.suspended' else 'user.reactivated' end, 'profile', p_user, v_name);
  end if;
end $$;

-- Exposed RPCs: signed-in users only (each checks its own permissions inside).
revoke execute on function public.reserve_material(uuid, integer, text) from public, anon;
revoke execute on function public.confirm_reservation(uuid) from public, anon;
revoke execute on function public.mark_reservation_ready(uuid) from public, anon;
revoke execute on function public.cancel_reservation(uuid, text) from public, anon;
revoke execute on function public.get_pickup_pass(uuid) from public, anon;
revoke execute on function public.lookup_pickup(text, text) from public, anon;
revoke execute on function public.complete_pickup(uuid) from public, anon;
revoke execute on function public.admin_set_user(uuid, public.user_role, boolean) from public, anon;
revoke execute on function public.expire_overdue_reservations() from public, anon;
grant execute on function public.reserve_material(uuid, integer, text) to authenticated;
grant execute on function public.confirm_reservation(uuid) to authenticated;
grant execute on function public.mark_reservation_ready(uuid) to authenticated;
grant execute on function public.cancel_reservation(uuid, text) to authenticated;
grant execute on function public.get_pickup_pass(uuid) to authenticated;
grant execute on function public.lookup_pickup(text, text) to authenticated;
grant execute on function public.complete_pickup(uuid) to authenticated;
grant execute on function public.admin_set_user(uuid, public.user_role, boolean) to authenticated;
grant execute on function public.expire_overdue_reservations() to authenticated;
