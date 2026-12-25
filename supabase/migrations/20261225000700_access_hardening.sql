begin;
drop policy read_access on public.rundowns;
create policy read_access on public.rundowns for select to authenticated using (
  app_private.event_access(event_id) and (app_private.event_internal(event_id) or pic_user_id=auth.uid() or vendor_user_id=auth.uid() or
  (client_visible and exists(select 1 from public.event_members where event_id=rundowns.event_id and user_id=auth.uid() and role='client'))));

create function public.event_team(eid uuid) returns table(user_id uuid,display_name text,role text)
language sql stable security definer set search_path = '' as $$
  select distinct on (team.user_id) team.user_id,p.display_name,team.role from (
    select m.user_id,m.role from public.event_members m where m.event_id=eid
    union all select m.user_id,'owner' from public.organization_members m join public.events e on e.organization_id=m.organization_id
      where e.id=eid and m.role='owner'
  ) team join public.profiles p on p.id=team.user_id
  where app_private.event_internal(eid)
  order by team.user_id,(team.role='owner') desc;
$$;
revoke all on function public.event_team(uuid) from public;
grant execute on function public.event_team(uuid) to authenticated;

create function app_private.validate_activity_assignment() returns trigger language plpgsql set search_path='' as $$
declare member_id uuid; resource text;
begin
  foreach member_id in array array[new.pic_user_id,new.vendor_user_id] loop
    if member_id is not null and not exists(
      select 1 from public.event_members m where m.event_id=new.event_id and m.user_id=member_id
      union all select 1 from public.organization_members m join public.events e on e.organization_id=m.organization_id
        where e.id=new.event_id and m.user_id=member_id and m.role='owner'
    ) then raise exception 'Assignment requires event membership'; end if;
  end loop;
  foreach resource in array new.resources loop
    if length(trim(resource)) not between 1 and 100 then raise exception 'Invalid resource name'; end if;
  end loop;
  new.resources:=array(select distinct lower(trim(value)) from unnest(new.resources) value order by lower(trim(value)));
  new.pic:=trim(new.pic);new.vendor:=trim(new.vendor);return new;
end;
$$;
create trigger validate_activity_assignment before insert or update on public.rundowns for each row execute function app_private.validate_activity_assignment();
create function app_private.prevent_dependency_delete() returns trigger language plpgsql set search_path='' as $$
begin
  if exists(select 1 from public.rundowns where event_id=old.event_id and old.id=any(dependencies)) then raise exception 'Remove activity dependencies first'; end if;
  return old;
end;
$$;
create trigger prevent_dependency_delete before delete on public.rundowns for each row execute function app_private.prevent_dependency_delete();

drop policy invitations_insert on public.invitations;
create policy invitations_insert on public.invitations for insert to authenticated with check (
  (app_private.org_member(organization_id,true) or (event_id is not null and app_private.event_access(event_id,'manage')))
  and invited_by=auth.uid() and (event_id is null or exists(select 1 from public.events e where e.id=event_id and e.organization_id=invitations.organization_id)));
drop policy invitations_read on public.invitations;
create policy invitations_read on public.invitations for select to authenticated using (
  lower(email)=lower(auth.jwt()->>'email') or app_private.org_member(organization_id,true) or
  (event_id is not null and app_private.event_access(event_id,'manage')));
create index tasks_reminder_due_idx on public.tasks(due_at) where assignee_id is not null and status in ('todo','ongoing','review');
commit;
