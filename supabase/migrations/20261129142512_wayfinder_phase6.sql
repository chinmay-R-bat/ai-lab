-- Wayfinder Phase 6: Auth-owned trip persistence and capability-based read-only sharing.
-- All public application tables are private by default; the share resolver is the
-- only intentionally anonymous read path and returns an allow-listed projection.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 120),
  locale text check (locale is null or char_length(locale) <= 40),
  preferred_currency text check (preferred_currency is null or preferred_currency ~ '^[A-Z]{3}$'),
  default_travel_pace text check (default_travel_pace is null or default_travel_pace in ('relaxed', 'balanced', 'packed')),
  default_traveller_count integer check (default_traveller_count is null or default_traveller_count between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  planning_mode text not null check (planning_mode in ('known_destination', 'discover_destination')),
  origin_name text not null check (char_length(origin_name) between 1 and 200),
  origin_place_id text,
  origin_lat double precision check (origin_lat is null or origin_lat between -90 and 90),
  origin_lng double precision check (origin_lng is null or origin_lng between -180 and 180),
  start_date date,
  end_date date,
  duration_days integer not null check (duration_days between 1 and 366),
  destination_timezone text,
  traveller_count integer not null check (traveller_count between 1 and 20),
  budget_amount numeric(18, 4) not null check (budget_amount > 0),
  budget_currency text not null check (budget_currency ~ '^[A-Z]{3}$'),
  budget_scope text not null check (budget_scope in ('whole_group', 'per_person')),
  include_origin_transport boolean not null default false,
  travel_pace text not null check (travel_pace in ('relaxed', 'balanced', 'packed')),
  transport_preferences jsonb not null default '[]'::jsonb check (jsonb_typeof(transport_preferences) = 'array'),
  accommodation_level text,
  interests jsonb not null default '[]'::jsonb check (jsonb_typeof(interests) = 'array'),
  custom_preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(custom_preferences) = 'object'),
  status text not null check (status in ('generated', 'modified', 'archived', 'failed')),
  legacy_local_id text check (legacy_local_id is null or char_length(legacy_local_id) between 1 and 160),
  current_snapshot jsonb not null check (jsonb_typeof(current_snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  check (end_date is null or start_date is null or end_date > start_date)
);

create unique index trips_owner_legacy_local_id_uidx
  on public.trips (owner_id, legacy_local_id)
  where legacy_local_id is not null;
create index trips_owner_updated_at_idx on public.trips (owner_id, updated_at desc);

create table public.trip_destinations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  sequence integer not null check (sequence >= 0),
  name text not null check (char_length(name) between 1 and 120),
  country_name text not null check (char_length(country_name) between 1 and 100),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  place_id text,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  timezone text not null,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  unique (trip_id, id),
  unique (trip_id, sequence)
);
create index trip_destinations_trip_id_idx on public.trip_destinations (trip_id);

create table public.trip_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_destination_id uuid,
  day_number integer not null check (day_number between 1 and 366),
  local_date date,
  timezone text not null,
  title text,
  planned_start_local time,
  planned_end_local time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  unique (trip_id, day_number),
  foreign key (trip_id, trip_destination_id)
    references public.trip_destinations (trip_id, id) on delete set null (trip_destination_id)
);
create index trip_days_trip_id_idx on public.trip_days (trip_id);

create table public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  trip_day_id uuid not null,
  source_item_id text not null check (char_length(source_item_id) between 1 and 160),
  sequence integer not null check (sequence between 0 and 10000),
  item_type text not null check (item_type in ('activity', 'meal', 'rest', 'free_time', 'transfer', 'custom')),
  attraction_provider text,
  attraction_provider_id text,
  place_id text,
  title text not null check (char_length(title) between 1 and 300),
  description text,
  reason text,
  local_date date,
  start_local time,
  end_local time,
  timezone text,
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  estimated_cost_amount numeric(18, 4),
  estimated_cost_currency text check (estimated_cost_currency is null or estimated_cost_currency ~ '^[A-Z]{3}$'),
  cost_basis text check (cost_basis is null or cost_basis in ('whole_group', 'per_person', 'per_day', 'per_item')),
  cost_status text check (cost_status is null or cost_status in ('verified', 'estimated', 'mock', 'stale', 'unavailable', 'user_provided')),
  data_status text not null check (data_status in ('verified', 'estimated', 'mock', 'stale', 'unavailable', 'user_provided')),
  source text,
  source_url text,
  fetched_at timestamptz,
  user_approved boolean not null default false,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  unique (trip_id, source_item_id),
  foreign key (trip_id, trip_day_id)
    references public.trip_days (trip_id, id) on delete cascade
);
create index itinerary_items_trip_id_idx on public.itinerary_items (trip_id);
create index itinerary_items_trip_day_order_idx on public.itinerary_items (trip_id, trip_day_id, sequence);
create index itinerary_items_place_id_idx on public.itinerary_items (place_id) where place_id is not null;

create table public.transport_legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  source_leg_id text not null check (char_length(source_leg_id) between 1 and 160),
  from_item_id uuid not null,
  to_item_id uuid not null,
  sequence integer not null check (sequence >= 0),
  mode text not null check (mode in ('walk', 'bicycle', 'drive', 'transit', 'rail', 'flight', 'ferry', 'unknown')),
  distance_meters double precision check (distance_meters is null or distance_meters >= 0),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 10080),
  estimated_cost_amount numeric(18, 4),
  estimated_cost_currency text check (estimated_cost_currency is null or estimated_cost_currency ~ '^[A-Z]{3}$'),
  route_geometry jsonb,
  provider text,
  source_url text,
  fetched_at timestamptz,
  data_status text not null check (data_status in ('verified', 'estimated', 'mock', 'stale', 'unavailable', 'user_provided')),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, id),
  unique (trip_id, source_leg_id),
  foreign key (trip_id, from_item_id)
    references public.itinerary_items (trip_id, id) on delete cascade,
  foreign key (trip_id, to_item_id)
    references public.itinerary_items (trip_id, id) on delete cascade,
  check (from_item_id <> to_item_id)
);
create index transport_legs_trip_id_idx on public.transport_legs (trip_id);
create index transport_legs_from_item_idx on public.transport_legs (trip_id, from_item_id);
create index transport_legs_to_item_idx on public.transport_legs (trip_id, to_item_id);

create table public.budget_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  source_budget_item_id text not null check (char_length(source_budget_item_id) between 1 and 160),
  itinerary_item_id uuid,
  category text not null check (category in ('origin_transport', 'intercity_transport', 'local_transport', 'accommodation', 'food', 'activity', 'fees', 'other', 'contingency')),
  label text not null check (char_length(label) between 1 and 200),
  amount numeric(18, 4),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  amount_basis text check (amount_basis is null or amount_basis in ('whole_group', 'per_person', 'per_day', 'per_item')),
  data_status text not null check (data_status in ('verified', 'estimated', 'mock', 'stale', 'unavailable', 'user_provided')),
  source text,
  source_url text,
  fetched_at timestamptz,
  quantity integer check (quantity is null or quantity between 1 and 100000),
  notes text,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, source_budget_item_id),
  foreign key (trip_id, itinerary_item_id)
    references public.itinerary_items (trip_id, id) on delete set null (itinerary_item_id)
);
create index budget_items_trip_id_idx on public.budget_items (trip_id);
create index budget_items_itinerary_item_idx on public.budget_items (trip_id, itinerary_item_id) where itinerary_item_id is not null;

create table public.trip_revisions (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  revision_number bigint not null check (revision_number > 0),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  change_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(change_metadata) = 'object'),
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (trip_id, revision_number)
);
create index trip_revisions_trip_created_idx on public.trip_revisions (trip_id, created_at desc);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  include_budget boolean not null default false,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (trip_id, owner_id)
    references public.trips (id, owner_id) on delete cascade
);
create index share_links_trip_owner_idx on public.share_links (trip_id, owner_id);
create index share_links_active_expiry_idx on public.share_links (expires_at) where revoked_at is null;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create function public.merge_profile_preferences(
  p_preferred_currency text,
  p_default_travel_pace text,
  p_default_traveller_count integer
)
returns setof public.profiles
language sql
security invoker
set search_path = ''
as $$
  update public.profiles
  set preferred_currency = coalesce(preferred_currency, p_preferred_currency),
      default_travel_pace = coalesce(default_travel_pace, p_default_travel_pace),
      default_traveller_count = coalesce(default_traveller_count, p_default_traveller_count)
  where id = (select auth.uid())
  returning *;
$$;

create function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(new.raw_user_meta_data->>'display_name', 120), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

comment on function public.handle_new_auth_user() is
  'Security-reviewed profile bootstrap: fixed empty search_path, inserts only the new auth user UUID, and is executable only as an auth.users trigger.';

create function public.save_trip_snapshot(
  p_trip_id uuid,
  p_snapshot jsonb,
  p_expected_updated_at timestamptz default null,
  p_legacy_local_id text default null,
  p_change_metadata jsonb default '{}'::jsonb
)
returns table (trip_id uuid, updated_at timestamptz, revision_number bigint)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_snapshot jsonb;
  v_request jsonb;
  v_destination jsonb;
  v_activity jsonb;
  v_updated_at timestamptz := clock_timestamp();
  v_created_at timestamptz;
  v_previous_updated_at timestamptz;
  v_previous_created_at timestamptz;
  v_destination_id uuid;
  v_day_id uuid;
  v_item_id uuid;
  v_revision_number bigint;
  v_was_found boolean := false;
begin
  if v_owner_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_trip_id is null or jsonb_typeof(p_snapshot) <> 'object' then
    raise exception using errcode = '22023', message = 'Invalid trip snapshot.';
  end if;
  if p_snapshot->>'id' is distinct from p_trip_id::text then
    raise exception using errcode = '22023', message = 'Trip snapshot ID does not match the requested trip.';
  end if;
  if jsonb_typeof(p_snapshot->'request') <> 'object'
    or jsonb_typeof(p_snapshot->'destination') <> 'object'
    or jsonb_typeof(p_snapshot->'activities') <> 'array'
    or jsonb_typeof(p_snapshot->'transportLegs') <> 'array'
    or jsonb_typeof(p_snapshot->'budgetItems') <> 'array' then
    raise exception using errcode = '22023', message = 'Trip snapshot is incomplete.';
  end if;
  if p_change_metadata is null or jsonb_typeof(p_change_metadata) <> 'object' then
    raise exception using errcode = '22023', message = 'Change metadata must be an object.';
  end if;

  select t.updated_at, t.created_at
    into v_previous_updated_at, v_previous_created_at
    from public.trips as t
    where t.id = p_trip_id and t.owner_id = v_owner_id
    for update;
  v_was_found := found;
  if v_was_found and p_expected_updated_at is not null
    and v_previous_updated_at <> p_expected_updated_at then
    raise exception using errcode = '40001', message = 'Trip changed in another session.';
  end if;
  if not v_was_found and p_expected_updated_at is not null then
    raise exception using errcode = 'P0002', message = 'Trip no longer exists.';
  end if;

  v_request := p_snapshot->'request';
  v_destination := p_snapshot->'destination';
  v_created_at := coalesce(
    v_previous_created_at,
    nullif(p_snapshot->>'createdAt', '')::timestamptz,
    v_updated_at
  );
  v_snapshot := jsonb_set(
    jsonb_set(p_snapshot, '{createdAt}', to_jsonb(v_created_at::text), true),
    '{updatedAt}', to_jsonb(v_updated_at::text), true
  );

  insert into public.trips (
    id, owner_id, title, planning_mode, origin_name, start_date, end_date,
    duration_days, destination_timezone, traveller_count, budget_amount,
    budget_currency, budget_scope, travel_pace, interests, custom_preferences,
    status, legacy_local_id, current_snapshot, created_at, updated_at
  ) values (
    p_trip_id,
    v_owner_id,
    v_snapshot->>'title',
    case v_request->>'mode' when 'known' then 'known_destination' else 'discover_destination' end,
    v_request->>'originName',
    nullif(v_request->>'startDate', '')::date,
    nullif(v_request->>'endDate', '')::date,
    (v_request->>'durationDays')::integer,
    v_request->>'destinationTimeZone',
    (v_request->>'travellerCount')::integer,
    (v_request->'budget'->>'amount')::numeric,
    v_request->'budget'->>'currency',
    v_request->'budget'->>'basis',
    v_request->>'pace',
    coalesce(v_request->'interests', '[]'::jsonb),
    v_request,
    v_snapshot->>'status',
    p_legacy_local_id,
    v_snapshot,
    v_created_at,
    v_updated_at
  )
  on conflict (id) do update set
    title = excluded.title,
    planning_mode = excluded.planning_mode,
    origin_name = excluded.origin_name,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    duration_days = excluded.duration_days,
    destination_timezone = excluded.destination_timezone,
    traveller_count = excluded.traveller_count,
    budget_amount = excluded.budget_amount,
    budget_currency = excluded.budget_currency,
    budget_scope = excluded.budget_scope,
    travel_pace = excluded.travel_pace,
    interests = excluded.interests,
    custom_preferences = excluded.custom_preferences,
    status = excluded.status,
    legacy_local_id = coalesce(excluded.legacy_local_id, public.trips.legacy_local_id),
    current_snapshot = excluded.current_snapshot,
    updated_at = excluded.updated_at
  where public.trips.owner_id = v_owner_id;

  delete from public.transport_legs as leg where leg.trip_id = p_trip_id;
  delete from public.budget_items as item where item.trip_id = p_trip_id;
  delete from public.itinerary_items as item where item.trip_id = p_trip_id;
  delete from public.trip_days as day where day.trip_id = p_trip_id;
  delete from public.trip_destinations as destination where destination.trip_id = p_trip_id;

  insert into public.trip_destinations (
    trip_id, sequence, name, country_name, place_id, latitude, longitude, timezone, snapshot
  ) values (
    p_trip_id,
    0,
    v_destination->>'name',
    v_destination->>'country',
    v_destination->>'id',
    nullif(v_destination->'coordinates'->>'latitude', '')::double precision,
    nullif(v_destination->'coordinates'->>'longitude', '')::double precision,
    coalesce(v_destination->>'timezone', v_request->>'destinationTimeZone'),
    v_destination
  ) returning id into v_destination_id;

  insert into public.trip_days (trip_id, trip_destination_id, day_number, local_date, timezone)
  select
    p_trip_id,
    v_destination_id,
    day_number,
    case when nullif(v_request->>'startDate', '') is null then null
      else (v_request->>'startDate')::date + (day_number - 1)
    end,
    coalesce(v_request->>'destinationTimeZone', v_destination->>'timezone')
  from generate_series(1, (v_request->>'durationDays')::integer) as days(day_number);

  for v_activity in
    select activity.value
    from jsonb_array_elements(v_snapshot->'activities') as activity(value)
  loop
    select day.id into v_day_id
      from public.trip_days as day
      where day.trip_id = p_trip_id
        and day.day_number = (v_activity->>'dayNumber')::integer;
    if v_day_id is null then
      raise exception using errcode = '22023', message = 'Activity day is outside the trip duration.';
    end if;
    insert into public.itinerary_items (
      trip_id, trip_day_id, source_item_id, sequence, item_type, place_id,
      title, reason, local_date, start_local, end_local, timezone, duration_minutes,
      estimated_cost_amount, estimated_cost_currency, cost_basis, cost_status,
      data_status, source, source_url, fetched_at, snapshot
    ) values (
      p_trip_id,
      v_day_id,
      v_activity->>'id',
      (v_activity->>'sequence')::integer,
      v_activity->>'type',
      v_activity->>'placeId',
      v_activity->>'title',
      v_activity->>'rationale',
      nullif(v_activity->>'localDate', '')::date,
      nullif(v_activity->>'startLocal', '')::time,
      nullif(v_activity->>'endLocal', '')::time,
      v_activity->>'timeZone',
      (v_activity->>'durationMinutes')::integer,
      nullif(v_activity->'estimatedCost'->>'amount', '')::numeric,
      v_activity->'estimatedCost'->>'currency',
      v_activity->'estimatedCost'->>'basis',
      v_activity->'estimatedCost'->>'status',
      coalesce(v_activity->>'status', 'mock'),
      v_activity->>'source',
      v_activity->>'sourceUrl',
      nullif(v_activity->>'fetchedAt', '')::timestamptz,
      v_activity
    ) returning id into v_item_id;
  end loop;

  insert into public.transport_legs (
    trip_id, source_leg_id, from_item_id, to_item_id, sequence, mode,
    distance_meters, duration_minutes, estimated_cost_amount,
    estimated_cost_currency, provider, source_url, fetched_at, data_status, snapshot
  )
  select
    p_trip_id,
    leg.value->>'id',
    from_item.id,
    to_item.id,
    row_number() over (order by leg.ordinality)::integer - 1,
    leg.value->>'mode',
    nullif(leg.value->>'distanceMeters', '')::double precision,
    nullif(leg.value->>'durationMinutes', '')::integer,
    nullif(leg.value->'estimatedCost'->>'amount', '')::numeric,
    leg.value->'estimatedCost'->>'currency',
    leg.value->>'source',
    leg.value->>'sourceUrl',
    nullif(leg.value->>'fetchedAt', '')::timestamptz,
    coalesce(leg.value->>'status', 'unavailable'),
    leg.value
  from jsonb_array_elements(v_snapshot->'transportLegs') with ordinality as leg(value, ordinality)
  join public.itinerary_items as from_item
    on from_item.trip_id = p_trip_id and from_item.source_item_id = leg.value->>'fromActivityId'
  join public.itinerary_items as to_item
    on to_item.trip_id = p_trip_id and to_item.source_item_id = leg.value->>'toActivityId';

  insert into public.budget_items (
    trip_id, source_budget_item_id, itinerary_item_id, category, label,
    amount, currency, amount_basis, data_status, source, source_url,
    fetched_at, quantity, notes, snapshot
  )
  select
    p_trip_id,
    item.value->>'id',
    activity.id,
    item.value->>'category',
    item.value->>'label',
    nullif(item.value->'amount'->>'amount', '')::numeric,
    item.value->'amount'->>'currency',
    item.value->'amount'->>'basis',
    item.value->>'status',
    item.value->>'source',
    item.value->>'sourceUrl',
    nullif(item.value->>'fetchedAt', '')::timestamptz,
    nullif(item.value->>'quantity', '')::integer,
    item.value->>'notes',
    item.value
  from jsonb_array_elements(v_snapshot->'budgetItems') as item(value)
  left join public.itinerary_items as activity
    on activity.trip_id = p_trip_id and activity.source_item_id = item.value->>'itineraryActivityId';

  select coalesce(max(revision.revision_number), 0) + 1
    into v_revision_number
    from public.trip_revisions as revision
    where revision.trip_id = p_trip_id;
  insert into public.trip_revisions (trip_id, revision_number, snapshot, change_metadata, actor_id)
  values (p_trip_id, v_revision_number, v_snapshot, p_change_metadata, v_owner_id);

  return query select p_trip_id, v_updated_at, v_revision_number;
end;
$$;

comment on function public.save_trip_snapshot(uuid, jsonb, timestamptz, text, jsonb) is
  'Atomic authenticated aggregate save. SECURITY INVOKER preserves RLS, checks expected_updated_at, synchronizes relational projections and appends a validated snapshot revision.';

create function public.import_trip_snapshot(p_legacy_local_id text, p_snapshot jsonb)
returns table (trip_id uuid, imported boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := auth.uid();
  v_trip_id uuid;
  v_snapshot jsonb;
begin
  if v_owner_id is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;
  if p_legacy_local_id is null or char_length(p_legacy_local_id) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'Invalid legacy local ID.';
  end if;
  select trip.id into v_trip_id
    from public.trips as trip
    where trip.owner_id = v_owner_id and trip.legacy_local_id = p_legacy_local_id;
  if found then
    return query select v_trip_id, false;
    return;
  end if;

  v_trip_id := gen_random_uuid();
  v_snapshot := jsonb_set(p_snapshot, '{id}', to_jsonb(v_trip_id::text), true);
  begin
    perform saved.trip_id
      from public.save_trip_snapshot(v_trip_id, v_snapshot, null, p_legacy_local_id, '{"action":"local_import"}'::jsonb) as saved;
    return query select v_trip_id, true;
  exception when unique_violation then
    select trip.id into v_trip_id
      from public.trips as trip
      where trip.owner_id = v_owner_id and trip.legacy_local_id = p_legacy_local_id;
    if v_trip_id is null then raise; end if;
    return query select v_trip_id, false;
  end;
end;
$$;
comment on function public.import_trip_snapshot(text, jsonb) is
  'Idempotent per-user local import. Runs in the caller transaction and leaves source browser storage untouched.';

create function public.resolve_trip_share(p_token_hash text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', trip.current_snapshot->'title',
    'destination', jsonb_build_object(
      'name', trip.current_snapshot->'destination'->'name',
      'country', trip.current_snapshot->'destination'->'country',
      'region', trip.current_snapshot->'destination'->'region',
      'timezone', trip.current_snapshot->'destination'->'timezone'
    ),
    'startDate', trip.current_snapshot->'request'->'startDate',
    'endDate', trip.current_snapshot->'request'->'endDate',
    'durationDays', trip.current_snapshot->'request'->'durationDays',
    'travellerCount', trip.current_snapshot->'request'->'travellerCount',
    'activities', coalesce((
      select jsonb_agg(
        jsonb_strip_nulls(jsonb_build_object(
          'dayNumber', activity->'dayNumber',
          'sequence', activity->'sequence',
          'type', activity->'type',
          'title', activity->'title',
          'localDate', activity->'localDate',
          'startLocal', activity->'startLocal',
          'endLocal', activity->'endLocal',
          'timeZone', activity->'timeZone',
          'durationMinutes', activity->'durationMinutes',
          'status', activity->'status',
          'source', activity->'source',
          'estimatedCost', case when link.include_budget then activity->'estimatedCost' else null end
        )) order by (activity->>'dayNumber')::integer, (activity->>'sequence')::integer
      )
      from jsonb_array_elements(trip.current_snapshot->'activities') as item(activity)
    ), '[]'::jsonb),
    'transportLegs', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'mode', leg->'mode',
        'distanceMeters', leg->'distanceMeters',
        'durationMinutes', leg->'durationMinutes',
        'status', leg->'status',
        'source', leg->'source',
        'estimatedCost', case when link.include_budget then leg->'estimatedCost' else null end
      )))
      from jsonb_array_elements(trip.current_snapshot->'transportLegs') as item(leg)
    ), '[]'::jsonb),
    'budget', case when link.include_budget and trip.current_snapshot->'budget' is not null then
      jsonb_strip_nulls(jsonb_build_object(
        'currency', trip.current_snapshot->'budget'->'currency',
        'budgetScope', trip.current_snapshot->'budget'->'budgetScope',
        'budgetGroupLimit', trip.current_snapshot->'budget'->'budgetGroupLimit',
        'knownSubtotal', trip.current_snapshot->'budget'->'knownSubtotal',
        'remainingKnownBudget', trip.current_snapshot->'budget'->'remainingKnownBudget',
        'missingRequiredCategories', trip.current_snapshot->'budget'->'missingRequiredCategories',
        'status', trip.current_snapshot->'budget'->'status'
      )) else null end,
    'budgetItems', case when link.include_budget then coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'category', item->'category',
        'label', item->'label',
        'amount', item->'amount',
        'status', item->'status',
        'source', item->'source',
        'sourceUrl', item->'sourceUrl',
        'quantity', item->'quantity'
      )))
      from jsonb_array_elements(trip.current_snapshot->'budgetItems') as budget_item(item)
    ), '[]'::jsonb) else '[]'::jsonb end,
    'feasibilityStatus', trip.current_snapshot->'feasibility'->'status',
    'includeBudget', link.include_budget
  )
  from public.share_links as link
  join public.trips as trip on trip.id = link.trip_id and trip.owner_id = link.owner_id
  where link.token_hash = p_token_hash
    and link.revoked_at is null
    and (link.expires_at is null or link.expires_at > now())
    and p_token_hash ~ '^[a-f0-9]{64}$'
  limit 1;
$$;
comment on function public.resolve_trip_share(text) is
  'Security-reviewed capability resolver: fixed search_path, exact token-hash lookup, active-link check, no general table access, and only allow-listed read-only fields.';

-- Explicit grants: no anonymous access to private application rows.
revoke all on public.profiles, public.trips, public.trip_destinations, public.trip_days,
  public.itinerary_items, public.transport_legs, public.budget_items, public.trip_revisions,
  public.share_links from public, anon, authenticated;
grant select, insert (id), update (display_name, locale, preferred_currency, default_travel_pace,
  default_traveller_count) on public.profiles to authenticated;
grant select, insert, update, delete on public.trips, public.trip_destinations, public.trip_days,
  public.itinerary_items, public.transport_legs, public.budget_items, public.share_links to authenticated;
grant select, insert on public.trip_revisions to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.merge_profile_preferences(text, text, integer) from public, anon, authenticated;
revoke all on function public.save_trip_snapshot(uuid, jsonb, timestamptz, text, jsonb) from public, anon, authenticated;
revoke all on function public.import_trip_snapshot(text, jsonb) from public, anon, authenticated;
revoke all on function public.resolve_trip_share(text) from public, anon, authenticated;
grant execute on function public.save_trip_snapshot(uuid, jsonb, timestamptz, text, jsonb) to authenticated;
grant execute on function public.import_trip_snapshot(text, jsonb) to authenticated;
grant execute on function public.merge_profile_preferences(text, text, integer) to authenticated;
grant execute on function public.resolve_trip_share(text) to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_destinations enable row level security;
alter table public.trip_days enable row level security;
alter table public.itinerary_items enable row level security;
alter table public.transport_legs enable row level security;
alter table public.budget_items enable row level security;
alter table public.trip_revisions enable row level security;
alter table public.share_links enable row level security;

create policy profiles_select_self on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_self on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_self on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy trips_select_owner on public.trips for select to authenticated using ((select auth.uid()) = owner_id);
create policy trips_insert_owner on public.trips for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy trips_update_owner on public.trips for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy trips_delete_owner on public.trips for delete to authenticated using ((select auth.uid()) = owner_id);

create policy trip_destinations_select_owner on public.trip_destinations for select to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_destinations_insert_owner on public.trip_destinations for insert to authenticated
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_destinations_update_owner on public.trip_destinations for update to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_destinations_delete_owner on public.trip_destinations for delete to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));

create policy trip_days_select_owner on public.trip_days for select to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_days_insert_owner on public.trip_days for insert to authenticated
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_days_update_owner on public.trip_days for update to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_days_delete_owner on public.trip_days for delete to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));

create policy itinerary_items_select_owner on public.itinerary_items for select to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy itinerary_items_insert_owner on public.itinerary_items for insert to authenticated
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy itinerary_items_update_owner on public.itinerary_items for update to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy itinerary_items_delete_owner on public.itinerary_items for delete to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));

create policy transport_legs_select_owner on public.transport_legs for select to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy transport_legs_insert_owner on public.transport_legs for insert to authenticated
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy transport_legs_update_owner on public.transport_legs for update to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy transport_legs_delete_owner on public.transport_legs for delete to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));

create policy budget_items_select_owner on public.budget_items for select to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy budget_items_insert_owner on public.budget_items for insert to authenticated
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy budget_items_update_owner on public.budget_items for update to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy budget_items_delete_owner on public.budget_items for delete to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));

create policy trip_revisions_select_owner on public.trip_revisions for select to authenticated
  using (exists (select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())));
create policy trip_revisions_insert_owner on public.trip_revisions for insert to authenticated
  with check (actor_id = (select auth.uid()) and exists (
    select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())
  ));

create policy share_links_select_owner on public.share_links for select to authenticated
  using (owner_id = (select auth.uid()) and exists (
    select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())
  ));
create policy share_links_insert_owner on public.share_links for insert to authenticated
  with check (owner_id = (select auth.uid()) and exists (
    select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())
  ));
create policy share_links_update_owner on public.share_links for update to authenticated
  using (owner_id = (select auth.uid()) and exists (
    select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())
  ))
  with check (owner_id = (select auth.uid()) and exists (
    select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())
  ));
create policy share_links_delete_owner on public.share_links for delete to authenticated
  using (owner_id = (select auth.uid()) and exists (
    select 1 from public.trips as trip where trip.id = trip_id and trip.owner_id = (select auth.uid())
  ));
