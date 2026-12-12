-- ════════════════════════════════════════════════════════════════════════
-- OFF-CUT — seed data
--
-- 1. Station locations (safe to run any time).
-- 2. SAMPLE listings, flagged is_sample = true and shown in the UI as
--    "Sample listing". They are owned by the first super admin, so create your
--    account and promote it first:
--      update public.profiles set role = 'super_admin' where email = 'you@uni.ac.uk';
--    then run this file in the Supabase SQL editor.
-- Remove sample listings later with:
--      delete from public.materials where is_sample and id not in (select material_id from public.reservations);
-- ════════════════════════════════════════════════════════════════════════

select set_config('offcut.system', 'on', true);

insert into public.pickup_locations (name, description, location_details, opening_hours, is_active) values
  ('OFF-CUT Station — Studio Block', 'The main station. Drop-offs are sorted onto labelled shelves by category; reserved items wait in the pickup rack.', 'Edit this: building, floor and room of your station.', 'Mon–Fri, 10:00–17:00', true),
  ('Model Workshop Drop Point', 'A smaller drop point for timber and acrylic offcuts straight from the workshop.', 'Edit this: workshop reception desk.', 'Mon–Thu, 12:00–16:00', true)
on conflict (name) do nothing;

do $$
declare
  v_owner uuid;
  v_station uuid;
  v_workshop uuid;
begin
  select id into v_owner from public.profiles where role = 'super_admin' order by created_at limit 1;
  if v_owner is null then
    raise notice 'No super admin yet — skipping sample listings. Promote your account and run seed.sql again.';
    return;
  end if;
  if exists (select 1 from public.materials where is_sample) then
    raise notice 'Sample listings already exist — skipping.';
    return;
  end if;
  select id into v_station from public.pickup_locations where name = 'OFF-CUT Station — Studio Block';
  select id into v_workshop from public.pickup_locations where name = 'Model Workshop Drop Point';

  insert into public.materials (owner_id, name, category, description, quantity, unit, dimensions, condition, pickup_location_id, keywords, storage_location, is_sample) values
    (v_owner, '5 mm foam board, white', 'foam-boards', 'Leftover from a site model. Clean white faces, no pin holes.', 4, 'sheets', 'A1 · 594 × 841 mm · 5 mm', 'like-new', v_station, '{foam board,foamcore,5mm,white}', 'Shelf B2', true),
    (v_owner, 'Corrugated cardboard sheets', 'foam-boards', 'Flattened single-wall corrugated board. Good for massing models and mock-ups.', 15, 'sheets', 'approx. 1000 × 700 mm', 'good', v_station, '{cardboard,corrugated}', 'Floor bay 1', true),
    (v_owner, 'Clear acrylic offcuts, 3 mm', 'plastic-acrylic', 'Laser-cutting offcuts, protective film still on most pieces.', 17, 'pieces', '50–300 mm sides · 3 mm thick', 'good', v_workshop, '{acrylic,perspex,clear}', null, true),
    (v_owner, 'Balsa strips, 3 × 3 mm', 'wood', 'Unopened bundle bought for a structure exercise. Straight and clean.', 40, 'pieces', '3 × 3 × 914 mm', 'new', v_station, '{balsa,strip}', 'Shelf D1', true),
    (v_owner, 'Off-white mount board, 1.4 mm', 'paper-card', 'Mount board left over from a portfolio review. Smooth face, no marks.', 3, 'sheets', 'A2 · 420 × 594 mm', 'like-new', v_station, '{mount board,card}', 'Shelf A1', true),
    (v_owner, 'Cotton fabric scraps, mixed colours', 'fabric-textiles', 'Cotton poplin and calico scraps sorted roughly by colour.', 2, 'bags', '20–60 cm pieces', 'good', v_station, '{cotton,calico,scraps}', 'Bin F3', true),
    (v_owner, 'Scale figures, 1:100', 'model-making', 'White plastic people for architectural models, about 30 left.', 1, 'packs', '1:100 scale', 'like-new', v_station, '{scale figures,people}', null, true),
    (v_owner, 'Tracing paper roll', 'paper-card', 'Partly used roll of 90 gsm tracing paper. Roughly 12 m left.', 1, 'rolls', '420 mm wide · ~12 m', 'good', v_station, '{tracing paper,roll}', null, true),
    (v_owner, 'Basswood strips, 2 × 6 mm', 'wood', 'Straight-grained basswood strips, never used.', 18, 'pieces', '2 × 6 × 600 mm', 'new', v_workshop, '{basswood,strip}', null, true),
    (v_owner, 'Cork sheets, 3 mm', 'other', 'Natural cork sheets, one has a corner cut off.', 3, 'sheets', '300 × 450 × 3 mm', 'good', v_station, '{cork}', null, true);
end $$;
