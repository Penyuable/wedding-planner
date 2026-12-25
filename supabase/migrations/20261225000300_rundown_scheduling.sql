begin;

create table public.event_sessions (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  name text not null check (length(name) between 1 and 150), starts_at timestamptz not null, ends_at timestamptz not null,
  check (ends_at > starts_at)
);
create index event_sessions_event_idx on public.event_sessions(event_id);
create table public.rundowns (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  title text not null check (length(trim(title)) between 1 and 150),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  priority integer not null default 50 check (priority between 0 and 100), required boolean not null default true,
  fixed_start timestamptz, starts_at timestamptz, ends_at timestamptz,
  buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 240),
  transition_minutes integer not null default 0 check (transition_minutes between 0 and 240),
  dependencies uuid[] not null default '{}' check (cardinality(dependencies) <= 100),
  resources text[] not null default '{}' check (cardinality(resources) <= 30),
  pic text not null default '' check (length(pic) <= 100), vendor text not null default '' check (length(vendor) <= 100),
  location text not null default '' check (length(location) <= 250), notes text not null default '' check (length(notes) <= 2000),
  sort_order integer not null default 0 check (sort_order between 0 and 10000),
  status text not null default 'pending' check (status in ('pending','ongoing','completed','skipped')),
  actual_start timestamptz, actual_end timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((starts_at is null and ends_at is null) or (starts_at is not null and ends_at = starts_at + duration_minutes * interval '1 minute')),
  check (actual_end is null or (actual_start is not null and actual_end >= actual_start))
);
create index rundowns_event_order_idx on public.rundowns(event_id,sort_order,id);
create table public.schedule_generations (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  generated_by uuid not null default auth.uid() references auth.users(id),
  event_revision integer not null,
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  configuration jsonb not null default '{}', applied_at timestamptz,
  created_at timestamptz not null default now()
);
create index schedule_generations_event_idx on public.schedule_generations(event_id,created_at desc);

create function app_private.validate_rundown() returns trigger language plpgsql set search_path = '' as $$
declare event public.events; dep uuid;
begin
  select * into event from public.events where id = new.event_id;
  if event.id is null then raise exception 'Event missing'; end if;
  if tg_op = 'UPDATE' and new.event_id <> old.event_id then raise exception 'Event cannot change'; end if;
  if new.fixed_start is not null and (new.fixed_start < event.starts_at or new.fixed_start + new.duration_minutes * interval '1 minute' > event.ends_at) then raise exception 'Fixed time outside event'; end if;
  if new.starts_at is not null then
    new.ends_at := new.starts_at + new.duration_minutes * interval '1 minute';
    if new.starts_at < event.starts_at or new.ends_at > event.ends_at or
      (new.fixed_start is not null and new.starts_at <> new.fixed_start) then raise exception 'Schedule invalid'; end if;
  else new.ends_at := null; end if;
  foreach dep in array new.dependencies loop
    if dep = new.id or not exists(select 1 from public.rundowns where id = dep and event_id = new.event_id) then raise exception 'Invalid dependency'; end if;
  end loop;
  if exists(with recursive ancestors(id) as (
    select unnest(new.dependencies) union select unnest(r.dependencies) from public.rundowns r join ancestors a on r.id = a.id
  ) select 1 from ancestors where id = new.id) then raise exception 'Cyclic dependency'; end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger validate_rundown before insert or update on public.rundowns for each row execute function app_private.validate_rundown();

create function app_private.bump_event_revision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.events set revision = revision + 1, updated_at = now() where id = coalesce(new.event_id,old.event_id);
  return coalesce(new,old);
end;
$$;
revoke all on function app_private.bump_event_revision() from public;
create trigger rundown_revision after insert or update or delete on public.rundowns for each row execute function app_private.bump_event_revision();
create function app_private.validate_event_change() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.organization_id <> old.organization_id then raise exception 'Organization cannot change'; end if;
  if exists(select 1 from public.rundowns where event_id = new.id and (
    starts_at < new.starts_at or ends_at > new.ends_at or fixed_start < new.starts_at or fixed_start + duration_minutes * interval '1 minute' > new.ends_at
  )) then raise exception 'Existing activities outside new boundaries'; end if;
  if (new.starts_at,new.ends_at) is distinct from (old.starts_at,old.ends_at) then new.revision := old.revision + 1; end if;
  new.updated_at := now(); return new;
end;
$$;
create trigger event_boundaries before update on public.events for each row execute function app_private.validate_event_change();

create function public.reorder_rundown(eid uuid, activity_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app_private.event_access(eid,'write') then raise exception 'Forbidden' using errcode='42501'; end if;
  perform 1 from public.events where id = eid for update;
  if cardinality(activity_ids) <> (select count(*) from public.rundowns where event_id = eid) or
    cardinality(activity_ids) <> (select count(distinct x) from unnest(activity_ids) x) or
    exists(select 1 from unnest(activity_ids) x where not exists(select 1 from public.rundowns where id = x and event_id = eid))
  then raise exception 'Reorder must contain every activity once'; end if;
  update public.rundowns r set sort_order = x.ordinality::integer from unnest(activity_ids) with ordinality x(id,ordinality) where r.id = x.id and r.event_id = eid;
end;
$$;
revoke all on function public.reorder_rundown(uuid,uuid[]) from public;
grant execute on function public.reorder_rundown(uuid,uuid[]) to authenticated;

create function public.apply_schedule(generation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare generation public.schedule_generations; event public.events; item jsonb; activity public.rundowns;
  start_time timestamptz; end_time timestamptz; dep uuid; dep_item jsonb; dep_activity public.rundowns;
begin
  select * into generation from public.schedule_generations where id = generation_id for update;
  if generation.id is null or not app_private.event_access(generation.event_id,'manage') then raise exception 'Forbidden' using errcode='42501'; end if;
  if generation.applied_at is not null then return; end if;
  select * into event from public.events where id = generation.event_id for update;
  if event.revision <> generation.event_revision then raise exception 'Schedule preview is stale' using errcode='40001'; end if;
  if generation.result->>'valid' <> 'true' or jsonb_typeof(generation.result->'items') <> 'array' then raise exception 'Invalid preview'; end if;
  if jsonb_array_length(generation.result->'items') <> (select count(distinct x->>'activity_id') from jsonb_array_elements(generation.result->'items') x)
    or exists(select 1 from public.rundowns r where r.event_id = event.id and r.required and not exists(select 1 from jsonb_array_elements(generation.result->'items') x where (x->>'activity_id')::uuid = r.id))
  then raise exception 'Missing or duplicate activities'; end if;
  for item in select * from jsonb_array_elements(generation.result->'items') loop
    select * into activity from public.rundowns where id = (item->>'activity_id')::uuid and event_id = event.id;
    start_time := (item->>'starts_at')::timestamptz; end_time := (item->>'ends_at')::timestamptz;
    if activity.id is null or start_time is null or end_time is null or start_time < event.starts_at or end_time > event.ends_at
      or end_time <> start_time + activity.duration_minutes * interval '1 minute' or
      (activity.fixed_start is not null and start_time <> activity.fixed_start) then raise exception 'Invalid activity interval'; end if;
    foreach dep in array activity.dependencies loop
      select x into dep_item from jsonb_array_elements(generation.result->'items') x where (x->>'activity_id')::uuid = dep;
      select * into dep_activity from public.rundowns where id = dep;
      if dep_item is null or start_time < (dep_item->>'ends_at')::timestamptz + (dep_activity.buffer_minutes + dep_activity.transition_minutes) * interval '1 minute' then raise exception 'Dependency conflict'; end if;
    end loop;
    if exists(select 1 from jsonb_array_elements(generation.result->'items') x join public.rundowns other on other.id = (x->>'activity_id')::uuid
      where other.id <> activity.id and start_time < (x->>'ends_at')::timestamptz + (other.buffer_minutes + other.transition_minutes) * interval '1 minute'
      and (x->>'starts_at')::timestamptz < end_time + (activity.buffer_minutes + activity.transition_minutes) * interval '1 minute'
      and ((activity.pic <> '' and lower(activity.pic) = lower(other.pic)) or (activity.vendor <> '' and lower(activity.vendor) = lower(other.vendor)) or activity.resources && other.resources))
    then raise exception 'Resource conflict'; end if;
  end loop;
  update public.rundowns set starts_at = null, ends_at = null where event_id = event.id;
  for item in select * from jsonb_array_elements(generation.result->'items') loop
    update public.rundowns set starts_at = (item->>'starts_at')::timestamptz where id = (item->>'activity_id')::uuid and event_id = event.id;
  end loop;
  update public.schedule_generations set applied_at = now() where id = generation_id;
end;
$$;
revoke all on function public.apply_schedule(uuid) from public;
grant execute on function public.apply_schedule(uuid) to authenticated;

do $$ declare tab text; begin
  foreach tab in array array['event_sessions','rundowns','schedule_generations'] loop
    execute format('alter table public.%I enable row level security',tab);
    execute format('revoke all on public.%I from public,anon,authenticated',tab);
    execute format('grant select on public.%I to authenticated',tab);
    execute format('create policy read_access on public.%I for select to authenticated using (app_private.event_access(event_id))',tab);
  end loop;
end $$;
grant insert,update,delete on public.rundowns,public.event_sessions to authenticated;
create policy write_access on public.rundowns for all to authenticated using (app_private.event_access(event_id,'write')) with check (app_private.event_access(event_id,'write'));
create policy write_access on public.event_sessions for all to authenticated using (app_private.event_access(event_id,'write')) with check (app_private.event_access(event_id,'write'));
grant insert on public.schedule_generations to authenticated;
create policy generation_insert on public.schedule_generations for insert to authenticated with check (app_private.event_access(event_id,'write') and generated_by = auth.uid() and applied_at is null);
commit;
