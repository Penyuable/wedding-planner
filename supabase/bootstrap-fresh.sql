-- Reset schema lama project Supabase lalu terapkan seluruh migration Wedding Planner.
-- PERINGATAN: semua tabel/fungsi di schema public akan dihapus. Data auth.users tetap dipertahankan.

drop trigger if exists on_auth_user_created on auth.users;
drop schema if exists app_private cascade;
drop schema if exists public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, service_role;
alter default privileges in schema public grant all on sequences to postgres, service_role;
alter default privileges in schema public grant all on functions to postgres, service_role;

-- ===== 20261225000100_profiles.sql =====
-- Phase 0 only: no organization/event schema and no automatic profile provisioning.
-- Inspect the target schema and migration history before applying to a hosted project.
begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
before update on public.profiles
for each row execute function public.set_profile_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
for select to authenticated
using ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

commit;

-- ===== 20261225000200_organizations_events.sql =====
begin;

create schema app_private;
revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;

create function app_private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'display_name', ''), 100));
  return new;
end;
$$;
revoke all on function app_private.handle_new_user() from public;
create trigger on_auth_user_created after insert on auth.users
for each row execute function app_private.handle_new_user();
insert into public.profiles(id) select id from auth.users on conflict (id) do nothing;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 100),
  created_at timestamptz not null default now()
);
create table public.organization_members (
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references auth.users(id),
  role text not null check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id);

create function app_private.org_member(oid uuid, owner_only boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.organization_members where organization_id = oid
    and user_id = (select auth.uid()) and (not owner_only or role = 'owner'));
$$;
revoke all on function app_private.org_member(uuid,boolean) from public;
grant execute on function app_private.org_member(uuid,boolean) to authenticated;

create function public.create_organization(org_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare oid uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  insert into public.organizations(name) values (trim(org_name)) returning id into oid;
  insert into public.organization_members(organization_id,user_id,role) values (oid,auth.uid(),'owner');
  return oid;
end;
$$;
revoke all on function public.create_organization(text) from public;
grant execute on function public.create_organization(text) to authenticated;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(trim(name)) between 2 and 150),
  category text not null default 'Wedding' check (length(category) between 1 and 50),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'Asia/Jakarta',
  venue text not null default '' check (length(venue) <= 250),
  address text not null default '' check (length(address) <= 1000),
  description text not null default '' check (length(description) <= 5000),
  status text not null default 'draft' check (status in ('draft','planning','ready','ongoing','completed','cancelled','archived')),
  revision integer not null default 0,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index events_org_time_idx on public.events(organization_id,starts_at);
create table public.event_members (
  event_id uuid not null references public.events(id),
  user_id uuid not null references auth.users(id),
  role text not null check (role in ('manager','coordinator','staff','client','vendor')),
  primary key(event_id,user_id)
);
create index event_members_user_idx on public.event_members(user_id);

create function app_private.event_access(eid uuid, access_level text default 'read')
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.events e where e.id = eid and (
    app_private.org_member(e.organization_id,true) or exists(
      select 1 from public.event_members m where m.event_id = eid and m.user_id = (select auth.uid())
      and (access_level = 'read' or
        (access_level = 'write' and m.role in ('manager','coordinator')) or
        (access_level in ('manage','finance','contacts') and m.role = 'manager'))
    )
  ));
$$;
revoke all on function app_private.event_access(uuid,text) from public;
grant execute on function app_private.event_access(uuid,text) to authenticated;
create function public.event_permissions(eid uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('read',app_private.event_access(eid,'read'),
    'write',app_private.event_access(eid,'write'),'manage',app_private.event_access(eid,'manage'),
    'finance',app_private.event_access(eid,'finance'),'contacts',app_private.event_access(eid,'contacts'));
$$;
revoke all on function public.event_permissions(uuid) from public;
grant execute on function public.event_permissions(uuid) to authenticated;

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  event_id uuid references public.events(id),
  email text not null check (length(email) <= 254 and position('@' in email) > 1),
  role text not null check (role in ('member','manager','coordinator','staff','client','vendor')),
  invited_by uuid not null default auth.uid() references auth.users(id),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  check ((event_id is null and role = 'member') or (event_id is not null and role <> 'member'))
);
create index invitations_email_idx on public.invitations(lower(email));
create function public.accept_invitation(invitation_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare invitation public.invitations;
begin
  select * into invitation from public.invitations where id = invitation_id for update;
  if invitation.id is null or invitation.expires_at <= now() or invitation.accepted_at is not null
    or lower(invitation.email) <> lower(coalesce(auth.jwt()->>'email','')) or auth.uid() is null
  then raise exception 'Invitation invalid or expired' using errcode='42501'; end if;
  if invitation.event_id is null then
    insert into public.organization_members values (invitation.organization_id,auth.uid(),'member',now()) on conflict do nothing;
  else
    insert into public.event_members(event_id,user_id,role) values (invitation.event_id,auth.uid(),invitation.role)
      on conflict (event_id,user_id) do update set role = excluded.role;
  end if;
  update public.invitations set accepted_at = now() where id = invitation_id;
  return coalesce(invitation.event_id,invitation.organization_id);
end;
$$;
revoke all on function public.accept_invitation(uuid) from public;
grant execute on function public.accept_invitation(uuid) to authenticated;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.events enable row level security;
alter table public.event_members enable row level security;
alter table public.invitations enable row level security;
revoke all on public.organizations, public.organization_members, public.events, public.event_members, public.invitations from public,anon,authenticated;
grant select on public.organizations,public.organization_members,public.events,public.event_members,public.invitations to authenticated;
grant update(name) on public.organizations to authenticated;
grant insert on public.events,public.invitations to authenticated;
grant update(name,category,starts_at,ends_at,timezone,venue,address,description,status) on public.events to authenticated;
grant update,delete on public.event_members to authenticated;
create policy org_read on public.organizations for select to authenticated using (app_private.org_member(id));
create policy org_update on public.organizations for update to authenticated using (app_private.org_member(id,true));
create policy org_members_read on public.organization_members for select to authenticated using (app_private.org_member(organization_id));
create policy events_read on public.events for select to authenticated using (app_private.event_access(id));
create policy events_insert on public.events for insert to authenticated with check (app_private.org_member(organization_id,true) and created_by = auth.uid());
create policy events_update on public.events for update to authenticated using (app_private.event_access(id,'manage')) with check (app_private.event_access(id,'manage'));
create policy event_members_read on public.event_members for select to authenticated using (app_private.event_access(event_id));
create policy event_members_write on public.event_members for all to authenticated using (app_private.event_access(event_id,'manage')) with check (app_private.event_access(event_id,'manage'));
create policy invitations_read on public.invitations for select to authenticated using (
  lower(email) = lower(auth.jwt()->>'email') or app_private.org_member(organization_id,true));
create policy invitations_insert on public.invitations for insert to authenticated with check (
  app_private.org_member(organization_id,true) and invited_by = auth.uid() and
  (event_id is null or exists(select 1 from public.events e where e.id = event_id and e.organization_id = invitations.organization_id)));

commit;

-- ===== 20261225000300_rundown_scheduling.sql =====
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

-- ===== 20261225000400_operations.sql =====
begin;
create function app_private.event_internal(eid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
select app_private.event_access(eid,'write') or exists(select 1 from public.event_members where event_id=eid and user_id=auth.uid() and role='staff');
$$;
revoke all on function app_private.event_internal(uuid) from public;
grant execute on function app_private.event_internal(uuid) to authenticated;

alter table public.rundowns add column pic_user_id uuid references auth.users(id),
  add column vendor_user_id uuid references auth.users(id), add column client_visible boolean not null default false;
drop policy read_access on public.rundowns;
create policy read_access on public.rundowns for select to authenticated using (
  app_private.event_internal(event_id) or pic_user_id=auth.uid() or vendor_user_id=auth.uid() or
  (client_visible and exists(select 1 from public.event_members where event_id=rundowns.event_id and user_id=auth.uid() and role='client')));
drop policy read_access on public.schedule_generations;
create policy read_access on public.schedule_generations for select to authenticated using (app_private.event_internal(event_id));

create table public.tasks (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  title text not null check (length(trim(title)) between 1 and 200),
  status text not null default 'todo' check (status in ('todo','ongoing','review','completed','cancelled')),
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  due_at timestamptz, assignee_id uuid references auth.users(id), assigned_to text not null default '' check (length(assigned_to)<=100),
  notes text not null default '' check (length(notes)<=2000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index tasks_event_due_idx on public.tasks(event_id,due_at);
create index tasks_assignee_idx on public.tasks(assignee_id);
create table public.task_checklists (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200), completed boolean not null default false
);
create table public.budgets (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  category text not null check (length(trim(category)) between 1 and 100),
  estimated numeric(16,2) not null check (estimated>=0), unique(event_id,category)
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  title text not null check (length(trim(title)) between 1 and 200),
  category text not null check (length(trim(category)) between 1 and 100),
  amount numeric(16,2) not null check (amount>=0), paid_amount numeric(16,2) not null default 0 check (paid_amount>=0 and paid_amount<=amount),
  due_at timestamptz, idempotency_key uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now()
);
create table public.vendors (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  name text not null check (length(trim(name)) between 1 and 150), category text not null default '' check (length(category)<=100),
  contact text not null default '' check (length(contact)<=250), notes text not null default '' check (length(notes)<=2000)
);
create table public.guests (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  name text not null check (length(trim(name)) between 1 and 150), category text not null default '' check (length(category)<=100),
  contact text not null default '' check (length(contact)<=250),
  rsvp text not null default 'pending' check (rsvp in ('pending','confirmed','declined')),
  guests_count integer not null default 1 check (guests_count between 1 and 100), table_name text not null default '' check (length(table_name)<=100)
);
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id),
  actor_id uuid references auth.users(id), action text not null, entity text not null, entity_id uuid,
  created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
  event_id uuid references public.events(id), message text not null,
  read_at timestamptz, created_at timestamptz not null default now()
);
create function app_private.audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.activity_logs(event_id,actor_id,action,entity,entity_id)
  values (coalesce(new.event_id,old.event_id),auth.uid(),tg_op,tg_table_name,coalesce(new.id,old.id));
  return coalesce(new,old);
end;
$$;
revoke all on function app_private.audit_change() from public;

create function app_private.protect_task() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    if new.event_id<>old.event_id then raise exception 'Event cannot change'; end if;
    if not app_private.event_access(old.event_id,'write') and (to_jsonb(new)-'status'-'updated_at') <> (to_jsonb(old)-'status'-'updated_at') then
      raise exception 'Only status changes allowed' using errcode='42501'; end if;
  end if;
  if new.assignee_id is not null and not exists(
    select 1 from public.event_members where event_id=new.event_id and user_id=new.assignee_id
    union all select 1 from public.events e join public.organization_members m on m.organization_id=e.organization_id
      where e.id=new.event_id and m.user_id=new.assignee_id and m.role='owner'
  ) then raise exception 'Assignee is not an event member'; end if;
  new.updated_at:=now(); return new;
end;
$$;
create trigger protect_task before insert or update on public.tasks for each row execute function app_private.protect_task();
create function app_private.notify_task() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.assignee_id is not null and (tg_op='INSERT' or new.assignee_id is distinct from old.assignee_id) then
    insert into public.notifications(user_id,event_id,message) values (new.assignee_id,new.event_id,'Tugas baru: '||new.title);
  end if;
  return new;
end;
$$;
revoke all on function app_private.notify_task() from public;
create trigger notify_task after insert or update on public.tasks for each row execute function app_private.notify_task();

create function public.budget_summary(eid uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare estimated numeric; actual numeric; paid numeric;
begin
  if not app_private.event_access(eid,'finance') then raise exception 'Forbidden' using errcode='42501'; end if;
  select coalesce(sum(b.estimated),0) into estimated from public.budgets b where event_id=eid;
  select coalesce(sum(e.amount),0),coalesce(sum(e.paid_amount),0) into actual,paid from public.expenses e where event_id=eid;
  return jsonb_build_object('estimated',estimated,'actual',actual,'paid',paid,'remaining',estimated-actual,'outstanding',actual-paid);
end;
$$;
revoke all on function public.budget_summary(uuid) from public;
grant execute on function public.budget_summary(uuid) to authenticated;

do $$ declare tab text; level text; begin
  foreach tab in array array['tasks','task_checklists','budgets','expenses','vendors','guests','activity_logs','notifications'] loop
    execute format('alter table public.%I enable row level security',tab);
    execute format('revoke all on public.%I from public,anon,authenticated',tab);
    execute format('grant select on public.%I to authenticated',tab);
    execute format('create index %I on public.%I(event_id)',tab||'_event_idx',tab);
    if tab in ('budgets','expenses','vendors','guests') then
      level:=case when tab in ('budgets','expenses') then 'finance' else 'contacts' end;
      execute format('grant insert,update,delete on public.%I to authenticated',tab);
      execute format('create policy scoped_access on public.%I for all to authenticated using (app_private.event_access(event_id,%L)) with check (app_private.event_access(event_id,%L))',tab,level,level);
    end if;
    if tab in ('tasks','task_checklists','budgets','expenses','vendors','guests') then
      execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function app_private.audit_change()',tab);
    end if;
  end loop;
end $$;
grant insert,update,delete on public.tasks,public.task_checklists to authenticated;
create policy task_read on public.tasks for select to authenticated using (app_private.event_internal(event_id) or (assignee_id=auth.uid() and app_private.event_access(event_id)));
create policy task_insert on public.tasks for insert to authenticated with check (app_private.event_access(event_id,'write'));
create policy task_update on public.tasks for update to authenticated using (app_private.event_access(event_id,'write') or (assignee_id=auth.uid() and app_private.event_access(event_id)));
create policy task_delete on public.tasks for delete to authenticated using (app_private.event_access(event_id,'write'));
create policy checklist_read on public.task_checklists for select to authenticated using (exists(select 1 from public.tasks t where t.id=task_id and t.event_id=task_checklists.event_id));
create policy checklist_write on public.task_checklists for all to authenticated using (app_private.event_access(event_id,'write')) with check (app_private.event_access(event_id,'write') and exists(select 1 from public.tasks t where t.id=task_id and t.event_id=task_checklists.event_id));
create policy logs_read on public.activity_logs for select to authenticated using (app_private.event_access(event_id,'manage'));
grant update(read_at) on public.notifications to authenticated;
create policy notifications_read on public.notifications for select to authenticated using (user_id=auth.uid() and (event_id is null or app_private.event_access(event_id)));
create policy notifications_update on public.notifications for update to authenticated using (user_id=auth.uid());
create trigger audit_rundown after insert or update or delete on public.rundowns for each row execute function app_private.audit_change();
commit;

-- ===== 20261225000500_duplicate_event.sql =====
begin;

-- Duplicates the planning structure of an event without copying schedule times,
-- actual expenses, activity history, or notifications. The copy starts as draft.
create function public.duplicate_event(source_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  source public.events;
  new_event_id uuid;
  activity public.rundowns;
  new_activity_id uuid;
  activity_map jsonb := '{}'::jsonb;
  new_dependencies uuid[];
  task public.tasks;
  new_task_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select * into source from public.events where id = source_id;
  if source.id is null then raise exception 'Event not found' using errcode = 'P0002'; end if;
  if not app_private.org_member(source.organization_id, true) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  insert into public.events(organization_id, name, category, starts_at, ends_at, timezone, venue, address, description, status, created_by)
  values (source.organization_id, left(trim(source.name) || ' (Salinan)', 150), source.category, source.starts_at, source.ends_at,
    source.timezone, source.venue, source.address, source.description, 'draft', auth.uid())
  returning id into new_event_id;

  -- Insert every activity unscheduled first so dependency updates see all rows.
  for activity in select * from public.rundowns where event_id = source_id order by sort_order, id loop
    new_activity_id := gen_random_uuid();
    activity_map := activity_map || jsonb_build_object(activity.id::text, new_activity_id::text);
    insert into public.rundowns(id, event_id, title, duration_minutes, priority, required, buffer_minutes,
      transition_minutes, dependencies, resources, pic, vendor, location, notes, sort_order, status, client_visible)
    values (new_activity_id, new_event_id, activity.title, activity.duration_minutes, activity.priority, activity.required,
      activity.buffer_minutes, activity.transition_minutes, '{}', activity.resources, activity.pic, activity.vendor,
      activity.location, activity.notes, activity.sort_order, 'pending', activity.client_visible);
  end loop;

  for activity in select * from public.rundowns where event_id = source_id loop
    select coalesce(array_agg((activity_map ->> dependency::text)::uuid), '{}'::uuid[]) into new_dependencies
    from unnest(activity.dependencies) dependency where activity_map ? dependency::text;
    if cardinality(new_dependencies) > 0 then
      update public.rundowns set dependencies = new_dependencies
      where id = (activity_map ->> activity.id::text)::uuid;
    end if;
  end loop;

  for task in select * from public.tasks where event_id = source_id order by created_at, id loop
    new_task_id := gen_random_uuid();
    insert into public.tasks(id, event_id, title, status, priority, due_at, assigned_to, notes)
    values (new_task_id, new_event_id, task.title, 'todo', task.priority, task.due_at, task.assigned_to, task.notes);
    insert into public.task_checklists(event_id, task_id, title, completed)
    select new_event_id, new_task_id, title, completed from public.task_checklists where task_id = task.id;
  end loop;

  insert into public.budgets(event_id, category, estimated)
  select new_event_id, category, estimated from public.budgets where event_id = source_id;
  insert into public.vendors(event_id, name, category, contact, notes)
  select new_event_id, name, category, contact, notes from public.vendors where event_id = source_id;
  insert into public.guests(event_id, name, category, contact, rsvp, guests_count, table_name)
  select new_event_id, name, category, contact, 'pending', guests_count, table_name from public.guests where event_id = source_id;

  return new_event_id;
end;
$$;
revoke all on function public.duplicate_event(uuid) from public;
grant execute on function public.duplicate_event(uuid) to authenticated;

commit;

notify pgrst, 'reload schema';
