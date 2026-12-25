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
