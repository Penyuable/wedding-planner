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
