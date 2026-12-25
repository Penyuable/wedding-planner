# Architecture

Web (Next.js/React/Tailwind) and future Flutter clients use the same NestJS REST API.
Business calculations and permission checks belong in the API. npm workspaces avoid
adding a separate monorepo orchestrator. TypeScript contracts share response shapes, not
business logic or runtime classes.

The NestJS 11 modular foundation uses the Express adapter, DTO validation, explicit
CORS origin, Helmet, per-process throttling, request IDs, a 10-second observable
timeout, and sanitized error responses. Network requests to Supabase have a separate
5-second abort timeout. Domain modules are split into `auth`, `organizations`, `events`,
`rundowns` (including scheduling engine), and `operations` (tasks, checklists, budgets,
expenses, vendors, guests, sessions, overview, calendar, notifications). Successful
responses use resource objects; errors use the shared `ApiErrorResponse`.

The web UI follows PRD color tokens and Indonesian copy. Implemented pages:

- `/app` dashboard with overview counters, event search, pagination, and event creation.
- `/app/events/[id]` event workspace with tabs for overview/sessions, rundown, automatic
  scheduling preview/apply, tasks with checklists, budget and expenses, vendors, guests,
  team members/invitations, and activity logs.
- `/app/organizations` organization creation, member list, organization invitations, and
  pending invitations for the signed-in email.
- `/app/calendar` monthly calendar of events, task deadlines, and payment deadlines.
- `/app/notifications` notification list with mark-read actions.
- `/app/profile` display name and password updates.

Loading, error, empty, success, and permission-limited states are rendered by the pages.
The rundown print layout uses the browser print dialog for PDF export; there is no
server-side PDF generator yet.

## Requirement decisions and remaining gaps

- ESLint 9 is deprecated upstream but is retained for the current Next.js React/import
  plugin peer requirements and installed Node 22.15 runtime. npm audit reported zero
  vulnerabilities at installation. Upgrade lint tooling once its plugin dependencies
  support ESLint 10.
- PRD section 5 allows explicitly authorized preparation/teardown outside event bounds,
  while SKILL.md requires every activity inside bounds. The current engine and database
  trigger enforce strict boundaries; the exception model is still deferred.
- Delay rescheduling and preparation-task automation are implemented with explicit
  previews/approval. See AUTOMATION.md. Hosted migrations and cron activation remain
  dependent on an authorized Supabase connection.
- Event duplication is limited to organization owners because creating events currently
  requires the owner role under RLS. Sessions and expenses are not copied.
- Documents/Storage, realtime synchronization, push notifications, notification preferences,
  and the Flutter client are not implemented.
- Production backup, deployment target, email delivery, monitoring, and Supabase environment
  separation remain unconfigured.
- Local tests use PGlite to apply all migrations and verify RLS/duplication behavior plus
  API HTTP and scheduling-engine tests. Supabase staging verification is still required.

## References

- [Next.js installation](https://nextjs.org/docs/app/getting-started/installation)
- [NestJS 11 foundation](https://docs.nestjs.com/v11/first-steps)
- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
