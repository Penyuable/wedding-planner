# Wedding Rundown & Event Planner

Setiap Acara, Terencana dengan Lebih Baik.

## Current scope

Web and API implementation for:

- Supabase Auth flows: register, login, email callback, password recovery, profile, password change.
- Organizations, members, invitations, and invitation acceptance.
- Dashboard with event search, pagination, and overview counters.
- Event workspace: event editing, duplication, archiving, sessions, members, and activity history.
- Rundown builder: activity CRUD, duplication, dependency picker, drag/arrow reorder, live status controls, and print/PDF layout.
- Smart schedule generation: deterministic preview, conflicts, unscheduled reasons, optional resource availability windows, validation, and explicit apply approval.
- Tasks with checklists, budgets and expenses with summary, vendors, and guests.
- Calendar with events, task deadlines, and payment deadlines.
- In-app notifications with mark-as-read.
- Automation: preparation-template preview/approval, timezone-aware task deadlines,
  idempotent task creation, delay-rescheduling previews with before/after comparisons,
  and database task reminders when `pg_cron` is configured.
- Responsive Indonesian UI copy following the PRD design tokens.

Flutter Android, realtime synchronization, document uploads, and Supabase Storage are **not implemented yet**.

Automation adds migrations `006`–`008` after the existing `005_duplicate_event` migration.
They are additive: no table/data drops. Audit the hosted schema and migration history,
then apply these migrations through the normal migration process. Do not run the fresh
bootstrap script to upgrade an existing database. Reminders run every 15 minutes only
if `pg_cron` is already installed; otherwise the UI reports that reminders are inactive.
See [docs/AUTOMATION.md](docs/AUTOMATION.md) for activation and limitations.

Migrations `001` through `005` are included and verified with an embedded PostgreSQL test. For a hosted project whose `public` schema predates these migrations, `supabase/bootstrap-fresh.sql` drops and recreates the `public` schema (preserving `auth.users` accounts), applies migrations `001`–`005`, and reloads the PostgREST schema cache. **It deletes existing `public` data**, so review it and take a backup before applying to any database with data that must be kept.

## Requirements and setup

- Node.js 22.13+ and npm 10+.
- Use the existing Supabase project supplied by the project owner; do not create a replacement.
- Read `SKILL.md` and `PRD.md` before development.

```powershell
npm.cmd ci
Copy-Item .env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local
```

Populate `apps/api/.env` with the existing project's URL and **publishable** key.
Populate the matching public values in `apps/web/.env.local`. No secret or
service-role key is needed. Environment templates intentionally contain no credentials.
Use separate environment files/secrets for development, staging, and production.

Run in two terminals:

```powershell
npm.cmd run dev:api
npm.cmd run dev:web
```

Open http://localhost:3000. The API defaults to http://localhost:3001/api/v1.
Swagger is available at `/api/v1/docs` outside production. The web server calls the
API using the server-only `API_URL`; browsers never access business tables directly.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run start --workspace=@wedding/api
npm.cmd run start --workspace=@wedding/web
```

`test` compiles API tests, runs HTTP integration and scheduling-engine tests, then runs
real embedded PostgreSQL migration/RLS tests using PGlite. The test's auth schema and
identities are isolated fixtures, never production records. This does not replace
testing against a dedicated Supabase staging database.

## Layout

- `apps/web`: Next.js App Router pages and components.
- `apps/api`: NestJS REST API modules (`auth`, `organizations`, `events`, `rundowns`, `scheduling`, `operations`).
- `apps/mobile`: mobile implementation scope; no Flutter application yet.
- `packages/api-contracts`: shared response types, imported as types only.
- `supabase/migrations`: versioned SQL; see `docs/ERD.md` before applying.
- `supabase/seed`: development data policy; no seed records yet.
- `docs`: architecture, API, database, and scheduling notes.
- `PRD.md`: canonical requirements; preserved in its original location.

## Security boundaries

Authentication uses Supabase access tokens. The API guard validates every token and
uses the caller-scoped Supabase client, so RLS is enforced; it never uses a service-role
key. Event permissions (`read`, `write`, `manage`, `finance`, `contacts`) are checked
on the backend before operations. Duplicating an event is limited to organization
owners. Rounding out production readiness still needs backup, monitoring, email
delivery, shared rate limiting for multiple API replicas, and trusted proxy config.

## Next work

Phase 6/7 items from the PRD: document management,
realtime updates, push notifications, and the Flutter Android client. See `docs/ARCHITECTURE.md`
for remaining constraints and known requirement gaps.
