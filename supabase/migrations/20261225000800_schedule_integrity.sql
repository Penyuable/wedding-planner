begin;
create function app_private.protect_started_schedule() returns trigger language plpgsql set search_path='' as $$
begin
  if old.status in ('ongoing','completed') and
    (new.starts_at,new.duration_minutes,new.fixed_start) is distinct from (old.starts_at,old.duration_minutes,old.fixed_start)
  then raise exception 'Started activity schedule cannot change'; end if;
  return new;
end;
$$;
create trigger protect_started_schedule before update on public.rundowns for each row execute function app_private.protect_started_schedule();

create function app_private.validate_scheduled_resources() returns trigger language plpgsql set search_path='' as $$
begin
  if new.starts_at is null then return new; end if;
  if exists(select 1 from public.rundowns other where other.event_id=new.event_id and other.id<>new.id and other.starts_at is not null
    and new.starts_at<other.ends_at+(other.buffer_minutes+other.transition_minutes)*interval '1 minute'
    and other.starts_at<new.starts_at+(new.duration_minutes+new.buffer_minutes+new.transition_minutes)*interval '1 minute'
    and ((new.pic<>'' and lower(trim(new.pic))=lower(trim(other.pic)))
      or (new.vendor<>'' and lower(trim(new.vendor))=lower(trim(other.vendor)))
      or exists(select 1 from unnest(new.resources) a join unnest(other.resources) b on lower(trim(a))=lower(trim(b)))
      or new.pic_user_id in (other.pic_user_id,other.vendor_user_id)
      or new.vendor_user_id in (other.pic_user_id,other.vendor_user_id)))
  then raise exception 'Scheduled resource conflict'; end if;
  if exists(select 1 from public.rundowns dep where dep.id=any(new.dependencies) and
    (dep.ends_at is null or new.starts_at<dep.ends_at+(dep.buffer_minutes+dep.transition_minutes)*interval '1 minute'))
  then raise exception 'Dependency not yet complete in planned schedule'; end if;
  if exists(select 1 from public.rundowns next_activity where next_activity.event_id=new.event_id and new.id=any(next_activity.dependencies)
    and next_activity.starts_at is not null and next_activity.starts_at<new.starts_at+(new.duration_minutes+new.buffer_minutes+new.transition_minutes)*interval '1 minute')
  then raise exception 'Dependent activity starts too early'; end if;
  return new;
end;
$$;
create trigger zz_validate_scheduled_resources before insert or update on public.rundowns for each row execute function app_private.validate_scheduled_resources();

create function app_private.validate_publish() returns trigger language plpgsql set search_path='' as $$
begin
  if new.status in ('ready','ongoing') and old.status is distinct from new.status and exists(
    select 1 from public.rundowns where event_id=new.id and required and starts_at is null
  ) then raise exception 'Required activities must be scheduled before publishing'; end if;
  return new;
end;
$$;
create trigger validate_publish before update on public.events for each row execute function app_private.validate_publish();
create or replace function public.apply_schedule(generation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare generation public.schedule_generations; event public.events; item jsonb; activity public.rundowns;
  start_time timestamptz; end_time timestamptz; dep uuid; dep_item jsonb; dep_activity public.rundowns; resource_key text;
begin
  select * into generation from public.schedule_generations where id = generation_id for update;
  if generation.id is null or not app_private.event_access(generation.event_id,'manage') then raise exception 'Forbidden' using errcode='42501'; end if;
  if generation.applied_at is not null then return; end if;
  select * into event from public.events where id = generation.event_id for update;
  if event.revision <> generation.event_revision then raise exception 'Schedule preview is stale' using errcode='40001'; end if;
  if generation.result->>'valid' is distinct from 'true' or jsonb_typeof(generation.result->'items') is distinct from 'array' then raise exception 'Invalid preview'; end if;
  if jsonb_array_length(generation.result->'items') <> (select count(distinct x->>'activity_id') from jsonb_array_elements(generation.result->'items') x)
    or exists(select 1 from public.rundowns r where r.event_id = event.id and r.required and not exists(select 1 from jsonb_array_elements(generation.result->'items') x where (x->>'activity_id')::uuid = r.id))
  then raise exception 'Missing or duplicate activities'; end if;
  for item in select * from jsonb_array_elements(generation.result->'items') loop
    select * into activity from public.rundowns where id = (item->>'activity_id')::uuid and event_id = event.id;
    start_time := (item->>'starts_at')::timestamptz; end_time := (item->>'ends_at')::timestamptz;
    if activity.id is null or start_time is null or end_time is null or start_time < event.starts_at or end_time > event.ends_at
      or end_time <> start_time + activity.duration_minutes * interval '1 minute' or
      (activity.fixed_start is not null and start_time <> activity.fixed_start) then raise exception 'Invalid activity interval'; end if;
    if activity.status not in ('ongoing','completed') and generation.configuration->>'not_before' is not null
      and activity.fixed_start is null and start_time<(generation.configuration->>'not_before')::timestamptz
    then raise exception 'Activity precedes rescheduling boundary'; end if;
    for resource_key in select unnest(activity.resources || array[
      case when activity.pic<>'' then 'pic:'||lower(trim(activity.pic)) end,
      case when activity.vendor<>'' then 'vendor:'||lower(trim(activity.vendor)) end,
      case when activity.pic_user_id is not null then 'user:'||activity.pic_user_id::text end,
      case when activity.vendor_user_id is not null then 'user:'||activity.vendor_user_id::text end
    ]) loop
      if resource_key is not null and exists(select 1 from jsonb_array_elements(coalesce(generation.configuration->'availability','[]'::jsonb)) w where lower(trim(w->>'resource'))=lower(trim(resource_key)))
        and not exists(select 1 from jsonb_array_elements(generation.configuration->'availability') w
          where lower(trim(w->>'resource'))=lower(trim(resource_key)) and start_time>=(w->>'starts_at')::timestamptz and end_time<=(w->>'ends_at')::timestamptz)
      then raise exception 'Resource unavailable during activity'; end if;
    end loop;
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
  update public.rundowns set starts_at = null, ends_at = null where event_id = event.id and status not in ('ongoing','completed');
  for item in select * from jsonb_array_elements(generation.result->'items') loop
    update public.rundowns set starts_at = (item->>'starts_at')::timestamptz where id = (item->>'activity_id')::uuid and event_id = event.id;
  end loop;
  update public.schedule_generations set applied_at = now() where id = generation_id;
end;
$$;

commit;
