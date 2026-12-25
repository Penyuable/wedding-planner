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
