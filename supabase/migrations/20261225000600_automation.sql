begin;
alter table public.tasks add column automation_key text check(length(automation_key)<=100);
create unique index tasks_automation_once on public.tasks(event_id,automation_key) where automation_key is not null;
alter table public.notifications add column reminder_key text;
create unique index notifications_reminder_once on public.notifications(user_id,reminder_key) where reminder_key is not null;

create function public.apply_preparation(eid uuid, expected_revision integer, items jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare event public.events; item jsonb; inserted integer:=0; affected integer;
begin
  if not app_private.event_access(eid,'write') then raise exception 'Forbidden' using errcode='42501'; end if;
  select * into event from public.events where id=eid for update;
  if expected_revision is null or event.revision<>expected_revision then raise exception 'Preparation preview is stale' using errcode='40001'; end if;
  if jsonb_typeof(items)<>'array' or jsonb_array_length(items)>100 then raise exception 'Invalid preparation input'; end if;
  for item in select * from jsonb_array_elements(items) loop
    if item->>'automation_key' is null or item->>'automation_key' not like 'preparation:v1:%' then raise exception 'Invalid automation key'; end if;
    insert into public.tasks(event_id,title,due_at,priority,automation_key,assignee_id,assigned_to)
      values(eid,item->>'title',(item->>'due_at')::timestamptz,item->>'priority',item->>'automation_key',auth.uid(),
        coalesce((select display_name from public.profiles where id=auth.uid()),''))
      on conflict (event_id,automation_key) where automation_key is not null do nothing;
    get diagnostics affected = row_count; inserted:=inserted+affected;
  end loop;
  return inserted;
end;
$$;
revoke all on function public.apply_preparation(uuid,integer,jsonb) from public;
grant execute on function public.apply_preparation(uuid,integer,jsonb) to authenticated;

create function app_private.deliver_task_reminders() returns integer
language plpgsql security definer set search_path = '' as $$
declare inserted integer;
begin
  insert into public.notifications(user_id,event_id,message,reminder_key)
  select t.assignee_id,t.event_id,'Tenggat tugas: '||t.title,'task:'||t.id::text||':'||extract(epoch from t.due_at)::text
  from public.tasks t join public.events e on e.id=t.event_id
  where t.assignee_id is not null and t.due_at<=now()+interval '24 hours'
    and t.status in ('todo','ongoing','review') and e.status not in ('completed','cancelled','archived')
    and (exists(select 1 from public.event_members m where m.event_id=t.event_id and m.user_id=t.assignee_id)
      or exists(select 1 from public.organization_members m where m.organization_id=e.organization_id and m.user_id=t.assignee_id and m.role='owner'))
  on conflict(user_id,reminder_key) where reminder_key is not null do nothing;
  get diagnostics inserted=row_count;return inserted;
end;
$$;
revoke all on function app_private.deliver_task_reminders() from public,anon,authenticated;

-- Never install extensions or replace an existing job without inspecting the hosted project.
do $$ begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    if not exists(select 1 from cron.job where jobname='wedding-task-reminders-v1') then
      perform cron.schedule('wedding-task-reminders-v1','*/15 * * * *','select app_private.deliver_task_reminders()');
    end if;
  end if;
end $$;

create function public.automation_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare scheduled boolean:=false;
begin
  if auth.uid() is null then raise exception 'Forbidden' using errcode='42501'; end if;
  if exists(select 1 from pg_extension where extname='pg_cron') then
    select exists(select 1 from cron.job where jobname='wedding-task-reminders-v1' and active and command='select app_private.deliver_task_reminders()') into scheduled;
  end if;
  return jsonb_build_object('task_reminders_scheduled',scheduled,'reminder_interval_minutes',15);
end;
$$;
revoke all on function public.automation_status() from public;
grant execute on function public.automation_status() to authenticated;
create or replace function public.duplicate_event(source_id uuid) returns uuid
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
    insert into public.tasks(id, event_id, title, status, priority, due_at, assigned_to, notes, automation_key)
    values (new_task_id, new_event_id, task.title, 'todo', task.priority, task.due_at, task.assigned_to, task.notes, task.automation_key);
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

commit;
