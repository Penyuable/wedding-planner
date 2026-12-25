-- Run as postgres in the existing project's Supabase SQL Editor.
-- Enables pg_cron and schedules the existing reminder worker every 15 minutes.
-- Does not delete event/task data or replace a different job with the same name.
begin;
select pg_advisory_xact_lock(hashtext('wedding-planner:task-reminder-activation-v1'));

do $$ begin
  if to_regprocedure('app_private.deliver_task_reminders()') is null then
    raise exception 'Reminder worker is missing. Apply the automation upgrade first.';
  end if;
  if not has_function_privilege(current_user,'app_private.deliver_task_reminders()','EXECUTE') then
    raise exception 'Run reminder activation using the authorized database administrator.' using errcode='42501';
  end if;
end $$;

create extension if not exists pg_cron with schema pg_catalog;

do $$
declare existing_job cron.job%rowtype;
begin
  if (select count(*) from cron.job where jobname='wedding-task-reminders-v1')>1 then
    raise exception 'Multiple matching jobs exist. Review them before enabling reminders.';
  end if;
  select * into existing_job from cron.job where jobname='wedding-task-reminders-v1';
  if found then
    if existing_job.command is distinct from 'select app_private.deliver_task_reminders()'
      or existing_job.username is distinct from current_user::text
      or existing_job.database is distinct from current_database() then
      raise exception 'Existing job has a different command, owner, or database. Review it before making changes.';
    end if;
    perform cron.alter_job(job_id:=existing_job.jobid,schedule:='*/15 * * * *',active:=true);
  else
    perform cron.schedule('wedding-task-reminders-v1','*/15 * * * *','select app_private.deliver_task_reminders()');
  end if;
end $$;
commit;

select jobid,jobname,schedule,active from cron.job where jobname='wedding-task-reminders-v1';
