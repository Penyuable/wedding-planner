# Automation

The event workspace's Automation tab provides two explicit preview/approval flows.

## Preparation tasks

Select a wedding or general-event preparation template. Deadlines subtract calendar
dates in the event timezone, preserving local clock time across daylight-saving
changes. Unrepresentable local times are rejected for manual review. Past deadlines
are flagged and never silently moved to today.

Approval creates missing tasks and assigns them to the caller. The unique
`(event_id, automation_key)` index prevents duplicates on retries. Existing titles,
deadlines, assignees, status, and manual edits remain unchanged. Duplication of an
event preserves automation keys, so applying the same template does not recreate
tasks that were copied. A changed event revision invalidates the preview.

## Delay rescheduling

Enter the earliest time pending activities can resume. The engine preserves started
activities and fixed times, does not pull future scheduled activities earlier, and
reuses availability windows from the last applied schedule unless supplied explicitly.
It considers actual completion/estimated ongoing completion, dependencies, durations,
buffers, transitions, event bounds, and shared PIC/vendor identities.

The preview lists changed activities, previous/proposed times, shifts, conflicts,
and unscheduled activities. Only managers/organization owners can approve. Stale
previews fail with 409. SQL rechecks intervals, availability, dependencies, required
activities, and resource conflicts; failures roll back the entire operation. Already
applied generations are idempotent. Generations record `deterministic-v2`.

## In-app deadline reminders

Migration `006_automation` defines a restricted database worker. It creates one
notification per assigned task/deadline when the task is due within 24 hours or
overdue, excluding completed/cancelled tasks and inactive events. A unique key
prevents repeat notifications. Changing the deadline permits a new reminder.

The worker cannot be invoked by anon/authenticated users. If `pg_cron` already
exists, the migration registers `wedding-task-reminders-v1` every 15 minutes; it does
not overwrite a job with that name. The status API checks whether the matching job
is active. The migration does not install extensions. An administrator must review
and activate `pg_cron` if unavailable, then register the documented worker through
the migration process. Notifications currently use the in-app channel only.

## Database deployment

### Activating inactive periodic reminders

When Automation works but periodic reminders are inactive, run
[../supabase/enable-task-reminders.sql](../supabase/enable-task-reminders.sql) in the
existing project's SQL Editor using the `postgres` administrator role. This enables
`pg_cron`, creates the app's 15-minute job if missing, or resumes an existing matching
job. Rerunning does not create another matching job. A conflicting command/owner is
rejected for review, and no event/task data is deleted. It requires the automation
upgrade to have been applied already.

After SQL succeeds, verify the returned row has `active=true` and
`schedule=*/15 * * * *`, then choose “Periksa Status” in the Automation tab. An active
schedule does not prove delivery: inspect the job's History after its next run. Only
assigned, unfinished tasks due within 24 hours or already overdue produce reminders.

The isolated activation test uses a cron API fixture; real extension installation and
delivery must be verified on Supabase. See the official
[Cron install](https://supabase.com/docs/guides/cron/install) and
[job activation/history](https://supabase.com/docs/guides/cron/quickstart) instructions.

Inspect existing hosted schema, policies, and migration history before applying
`006_automation`, `007_access_hardening`, and `008_schedule_integrity`. These migrations
do not delete existing records. New validation rejects inconsistent schedule edits;
review legacy conflicts before deployment. Existing migrations `001`–`005` remain
unchanged. Do not use `bootstrap-fresh.sql` to upgrade an existing database.

Hosted migration execution and cron delivery require an authorized Supabase connection.
Embedded PostgreSQL tests simulate Supabase roles/Auth; they do not verify hosted cron.

## Fixing “Automation belum diaktifkan pada database”

Missing RPCs/columns return `DATABASE_SCHEMA_NOT_READY` from the API. This is a schema
deployment issue, not a temporary connection outage. The UI shows one setup notice
and disables automation actions until the database is ready; “Periksa Lagi” retries.

An administrator can review and run [../supabase/upgrade-automation.sql](../supabase/upgrade-automation.sql)
in the existing project's Supabase SQL Editor. It contains migrations 006–008 in one
transaction, checks the base schema and RLS, and reloads the PostgREST schema cache.
It preserves existing tables/data and rejects reruns/partial upgrades for inspection.
Do not use `bootstrap-fresh.sql` for this repair.

Regenerate the SQL after changing source migrations:

```powershell
npm.cmd run db:automation-upgrade
```

After successful SQL execution, select “Periksa Lagi” in the Automation tab. Cron
reminders can remain inactive while checklist and reschedule workflows are available.
