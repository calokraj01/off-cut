\set ON_ERROR_STOP 0
\c offcut_test
-- users via auth trigger
insert into auth.users (id, email, raw_user_meta_data) values
 ('11111111-1111-1111-1111-111111111111','maya@uni.test','{"full_name":"Maya Raman","department":"Architecture","year_of_study":"Year 3"}'),
 ('22222222-2222-2222-2222-222222222222','theo@uni.test','{"full_name":"Theo Lindqvist","department":"Product","year_of_study":"Year 2"}'),
 ('33333333-3333-3333-3333-333333333333','staff@uni.test','{"full_name":"Jordan Pike"}'),
 ('44444444-4444-4444-4444-444444444444','boss@uni.test','{"full_name":"Sam Okafor"}');
update profiles set role='station_admin' where email='staff@uni.test';
update profiles set role='super_admin' where email='boss@uni.test';
\i supabase/seed.sql
select count(*) as sample_materials from materials where is_sample;

-- domain restriction
update platform_settings set allowed_email_domains='{uni.test}';
\echo '--- expect error: bad domain'
insert into auth.users (email) values ('x@gmail.com');
insert into auth.users (email) values ('ok@student.uni.test');
select email from profiles where email like 'ok@%';

\echo '=== as MAYA (student)'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select count(*) as visible_profiles from profiles;  -- expect 1
\echo '--- expect error: escalate role (silently ignored)'
update profiles set role='super_admin' where id=auth.uid();
select role from profiles where id=auth.uid();
\echo '--- create listing'
insert into materials (owner_id,name,category,description,quantity,unit,condition,pickup_location_id, is_sample, storage_location, status)
  select auth.uid(),'Test foam board','foam-boards','Some leftover boards here',5,'sheets','good',id, true, 'Shelf X', 'exchanged' from pickup_locations limit 1;
select name, status, is_sample, storage_location from materials where owner_id=auth.uid();
\echo '--- expect error: insert as someone else'
insert into materials (owner_id,name,category,description,quantity,unit,condition,pickup_location_id)
  select '22222222-2222-2222-2222-222222222222','Hack','foam-boards','Some leftover boards here',5,'sheets','good',id from pickup_locations limit 1;
\echo '--- expect 0 rows: edit others listing'
update materials set name='hacked' where is_sample;
\echo '--- expect error: student setting rejected'
update materials set status='rejected' where owner_id=auth.uid();
\echo '--- expect error: direct reservation insert'
insert into reservations (material_id, requester_id, owner_id, quantity) select id, auth.uid(), owner_id, 1 from materials where is_sample limit 1;
\echo '--- reserve 2 of sample foam board'
select reserve_material((select id from materials where name='5 mm foam board, white'), 2, 'for my model') as res1 \gset
select quantity, status from materials where name='5 mm foam board, white';
\echo '--- expect error: duplicate'
select reserve_material((select id from materials where name='5 mm foam board, white'), 1);
\echo '--- expect error: too many'
select reserve_material((select id from materials where name='Balsa strips, 3 × 3 mm'), 41);
\echo '--- expect error: own listing'
select reserve_material((select id from materials where name='Test foam board'), 1);
\echo '--- expect error: column pickup_code denied'
select pickup_code from reservations;
select id, status from reservations;
\echo '--- expect error: student confirm of other owner listing (owner is super admin)'
select confirm_reservation(:'res1');
\echo '--- expect error: student lookup'
select lookup_pickup('ABCDEF');
reset role;

\echo '=== as THEO (student) cannot see maya reservation'
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select count(*) as theo_sees_reservations from reservations;
select count(*) as theo_sees_activity from activity_logs;
select reserve_material((select id from materials where name='Test foam board'), 5) as res2 \gset
select status, quantity from materials where name='Test foam board';  -- reserved, 0
reset role;

\echo '=== as MAYA (owner) confirm theo reservation'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select confirm_reservation(:'res2');
\echo '--- maya cannot see theo pickup pass'
select * from get_pickup_pass(:'res2');
\echo '--- expect error: archive with active reservation'
update materials set status='archived' where name='Test foam board';
reset role;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select pickup_code as code2, qr_token as tok2 from get_pickup_pass(:'res2') \gset
\echo code=:code2
reset role;

\echo '=== as STAFF'
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select confirm_reservation(:'res1');
select mark_reservation_ready(:'res1');
select lookup_pickup('oc-' || lower(:'code2')) = :'res2'::uuid as lookup_by_code_ok;
select lookup_pickup(null, :'tok2') = :'res2'::uuid as lookup_by_token_ok;
select complete_pickup(:'res2');
\echo '--- expect error: complete twice'
select complete_pickup(:'res2');
select status from materials where name='Test foam board'; -- exchanged
update materials set storage_location='Shelf Z', quantity=3 where name='Balsa strips, 3 × 3 mm';
select quantity, storage_location from materials where name='Balsa strips, 3 × 3 mm';
\echo '--- expect error: staff admin_set_user'
select admin_set_user('11111111-1111-1111-1111-111111111111', 'super_admin');
reset role;

\echo '=== as MAYA cancel res1, quantity restored'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select cancel_reservation(:'res1', 'changed plans');
select quantity, status from materials where name='5 mm foam board, white';
select title from notifications order by created_at;
reset role;

\echo '=== expiry'
update reservations set status='pending', pickup_deadline=now()-interval '1 hour', cancelled_at=null where id=:'res1';
update materials set quantity = quantity - 2 where name='5 mm foam board, white';
select expire_overdue_reservations() as expired;
select status from reservations where id=:'res1';

\echo '=== SUPER ADMIN'
set role authenticated; set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select admin_set_user('11111111-1111-1111-1111-111111111111', null, true);
\echo '--- expect error: self'
select admin_set_user('44444444-4444-4444-4444-444444444444', 'student');
select action, details from activity_logs order by created_at desc limit 6;
reset role;
\echo '=== suspended MAYA cannot reserve'
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select reserve_material((select id from materials where name='Cork sheets, 3 mm'), 1);
reset role;
\echo '=== anon sees public listings, no rpc'
set role anon;
select count(*) as anon_listings from materials;
select count(*) from public_profiles;
select reserve_material((select id from materials where name='Cork sheets, 3 mm'), 1);
reset role;
