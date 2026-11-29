begin;
select plan(24);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  is_sso_user, is_anonymous
) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wayfinder-a@example.invalid', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false, false),
  ('20000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wayfinder-b@example.invalid', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false, false)
on conflict (id) do nothing;

insert into public.trips (
  id, owner_id, title, planning_mode, origin_name, duration_days, traveller_count,
  budget_amount, budget_currency, budget_scope, travel_pace, status, current_snapshot
) values
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Trip A', 'known_destination', 'Origin A', 1, 2, 100, 'INR', 'whole_group', 'balanced', 'generated',
   '{"id":"30000000-0000-4000-8000-000000000003","title":"Trip A","request":{"startDate":"2026-12-01","endDate":"2026-12-02","durationDays":1,"travellerCount":2},"destination":{"name":"Venice","country":"Italy","region":"Veneto","timezone":"Europe/Rome"},"activities":[{"dayNumber":1,"sequence":0,"type":"activity","title":"Canal walk","localDate":"2026-12-01","startLocal":"09:00","endLocal":"10:00","timeZone":"Europe/Rome","durationMinutes":60,"status":"mock","estimatedCost":{"amount":"10","currency":"INR","basis":"per_person","status":"estimated","source":"Demo estimate"}}],"transportLegs":[],"budget":{"status":"within_budget"},"budgetItems":[],"feasibility":{"status":"feasible"}}'),
  ('40000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002', 'Trip B', 'known_destination', 'Origin B', 1, 1, 50, 'INR', 'whole_group', 'relaxed', 'generated',
   '{"id":"40000000-0000-4000-8000-000000000004","title":"Trip B","request":{"durationDays":1,"travellerCount":1},"destination":{"name":"Delhi","country":"India","region":"Delhi","timezone":"Asia/Kolkata"},"activities":[],"transportLegs":[],"budget":null,"budgetItems":[],"feasibility":{"status":"feasible"}}');

insert into public.trip_destinations (id, trip_id, sequence, name, country_name, timezone, snapshot) values
  ('50000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000003', 0, 'Venice', 'Italy', 'Europe/Rome', '{"name":"Venice"}'),
  ('60000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000004', 0, 'Delhi', 'India', 'Asia/Kolkata', '{"name":"Delhi"}');
insert into public.trip_days (id, trip_id, trip_destination_id, day_number, timezone) values
  ('70000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-000000000005', 1, 'Europe/Rome'),
  ('80000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000004', '60000000-0000-4000-8000-000000000006', 1, 'Asia/Kolkata');
insert into public.itinerary_items (
  id, trip_id, trip_day_id, source_item_id, sequence, item_type, title,
  duration_minutes, data_status, snapshot
) values
  ('90000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000003', '70000000-0000-4000-8000-000000000007', 'activity-a', 0, 'activity', 'Canal walk', 60, 'mock', '{"title":"Canal walk"}'),
  ('a0000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000008', 'activity-b', 0, 'activity', 'Museum visit', 60, 'mock', '{"title":"Museum visit"}');

insert into public.share_links (id, trip_id, owner_id, token_hash, include_budget, expires_at) values
  ('b0000000-0000-4000-8000-00000000000b', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', repeat('a', 64), true, now() + interval '1 day'),
  ('c0000000-0000-4000-8000-00000000000c', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', repeat('b', 64), false, now() + interval '1 day'),
  ('d0000000-0000-4000-8000-00000000000d', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', repeat('c', 64), true, now() - interval '1 day'),
  ('e0000000-0000-4000-8000-00000000000e', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', repeat('d', 64), true, null)
on conflict do nothing;
update public.share_links set revoked_at = now()
where id = 'e0000000-0000-4000-8000-00000000000e';

select ok(not exists (
  select 1 from pg_class as relation
  join pg_namespace as schema on schema.oid = relation.relnamespace
  where schema.nspname = 'public'
    and relation.relname = any(array['profiles','trips','trip_destinations','trip_days','itinerary_items','transport_legs','budget_items','trip_revisions','share_links'])
    and not relation.relrowsecurity
), 'RLS is enabled on every application table');
select ok(not has_table_privilege('anon', 'public.trips', 'select'), 'anonymous role cannot select private trips');
select ok(not has_table_privilege('anon', 'public.share_links', 'select'), 'anonymous role cannot select share rows');
select ok(has_function_privilege('anon', 'public.resolve_trip_share(text)', 'execute'), 'anonymous role can execute only the share resolver');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.trips), 1::bigint, 'user A can read their own trip');
select is((select count(*) from public.profiles), 1::bigint, 'user A can read their own profile');
select is((select count(*) from public.profiles where id = '20000000-0000-4000-8000-000000000002'), 0::bigint, 'user A cannot read user B profile');
select is((select preferred_currency from public.merge_profile_preferences('EUR', 'relaxed', 3)), 'EUR'::text, 'local preferences fill empty profile values');
select is((select preferred_currency from public.merge_profile_preferences('USD', 'packed', 5)), 'EUR'::text, 'preference merge preserves existing account values');
select is((select count(*) from public.trips where id = '40000000-0000-4000-8000-000000000004'), 0::bigint, 'user A cannot read user B trip');
select results_eq(
  $$with changed as (update public.trips set title = 'Unauthorized' where id = '40000000-0000-4000-8000-000000000004' returning 1) select count(*) from changed$$,
  $$values (0::bigint)$$,
  'user A cannot update user B trip'
);
select results_eq(
  $$with removed as (delete from public.trips where id = '40000000-0000-4000-8000-000000000004' returning 1) select count(*) from removed$$,
  $$values (0::bigint)$$,
  'user A cannot delete user B trip'
);
select is((select count(*) from public.itinerary_items where trip_id = '30000000-0000-4000-8000-000000000003'), 1::bigint, 'user A can read child rows of their trip');
select is((select count(*) from public.itinerary_items where trip_id = '40000000-0000-4000-8000-000000000004'), 0::bigint, 'user A cannot read child rows of user B trip');
select throws_ok(
  $$insert into public.trip_days (trip_id, day_number, timezone) values ('40000000-0000-4000-8000-000000000004', 2, 'Asia/Kolkata')$$,
  '42501', null, 'user A cannot create child rows under user B trip'
);
select is((select count(*) from public.share_links where trip_id = '30000000-0000-4000-8000-000000000003'), 4::bigint, 'user A can manage share links for their trip');
select is((public.resolve_trip_share(repeat('a', 64))->>'title'), 'Trip A', 'active share returns its allow-listed title');
select is((public.resolve_trip_share(repeat('a', 64))->'budget'->>'status'), 'within_budget', 'budget is returned only when the share opts in');
select is((public.resolve_trip_share(repeat('a', 64))->>'ownerEmail'), null::text, 'share projection excludes owner email');
select is((public.resolve_trip_share(repeat('b', 64))->'budget'), 'null'::jsonb, 'share without budget hides budget details');
select is(public.resolve_trip_share(repeat('c', 64)), null::jsonb, 'expired share is unavailable');
select is(public.resolve_trip_share(repeat('d', 64)), null::jsonb, 'revoked share is unavailable');

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((public.resolve_trip_share(repeat('a', 64))->>'title'), 'Trip A', 'anonymous visitor can read an active share projection');
select is((select count(*) from pg_class as relation
  join pg_namespace as schema on schema.oid = relation.relnamespace
  where schema.nspname = 'public' and relation.relname = 'trips'
    and has_table_privilege('anon', relation.oid, 'select')), 0::bigint, 'share access does not grant general private trip select');

select * from finish();
rollback;
