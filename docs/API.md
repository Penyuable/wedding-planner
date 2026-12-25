# API v1

Base URL: `/api/v1`. All business endpoints require `Authorization: Bearer <supabase-access-token>`.
Successful responses return resource objects, lists, or the shapes noted below. Errors use
`ApiErrorResponse`. Validation uses DTO whitelisting; unexpected properties are rejected.

## Health

| Method | Path | Access | Result |
|---|---|---|---|
| GET | `/health` | Public | `{ "status": "ok" }` |
| GET | `/health/ready` | Public | readiness of Supabase Auth connectivity |
| GET | `/docs`, `/docs-json` | Non-production | Swagger UI / OpenAPI |

## Authentication

| Method | Path | Result |
|---|---|---|
| POST | `/auth/register` | Supabase sign-up result and verification message |
| POST | `/auth/login` | Session |
| POST | `/auth/recovery` | Password recovery request message |
| POST | `/auth/logout` | Ends the current session |
| GET | `/auth/me` | `{ id, email, profile }` |
| PATCH | `/auth/profile` | Updated profile (`display_name`) |
| PATCH | `/auth/password` | Updates password |

## Organizations and invitations

| Method | Path | Notes |
|---|---|---|
| GET | `/organizations` | Paginated organization list (`Page`) |
| POST | `/organizations` | Creates an organization; caller becomes owner |
| GET | `/organizations/:id/members` | Array of `{ user_id, role }` |
| POST | `/organizations/:id/invitations` | Owner only; body `{ email, role, event_id? }` |
| GET | `/invitations` | Array of unaccepted, unexpired invitations matching the caller or caller's owned organizations |
| POST | `/invitations/:id/accept` | Accepts an invitation for the caller's email |

## Events

| Method | Path | Notes |
|---|---|---|
| GET | `/events` | Paginated, `search`, `status`, `direction` |
| POST | `/events` | Organization owner creates the event |
| GET | `/events/:id` | `{ event, permissions }` |
| PATCH | `/events/:id` | Requires `manage`; organization cannot change |
| DELETE | `/events/:id` | Archives the event; requires `manage` |
| POST | `/events/:id/duplicate` | Organization owner duplicates planning structure; returns new draft event |
| GET | `/events/:id/members` | Scoped team array `{ user_id, display_name, role }`; includes organization owners for internal users |
| PATCH | `/events/:id/members` | `manage`; updates role for an existing member |

Event duplication copies event details and the rundown structure unscheduled (times, fixed
start, actual times, and status reset; dependencies remapped). Sessions are not copied. Tasks
are reset to `todo` with checklists, budgets/vendors are copied, guests keep details with
RSVP reset to `pending`. Expenses, activity logs, and notifications are not copied.

## Rundown and scheduling

| Method | Path | Notes |
|---|---|---|
| GET | `/events/:id/rundowns` | Paginated activities |
| POST | `/events/:id/rundowns` | Requires `write` |
| PATCH | `/rundowns/:id` | Requires `write` |
| DELETE | `/rundowns/:id` | Requires `write`; rejects if other activities depend on it |
| PATCH | `/events/:id/rundowns/reorder` | Body `{ ids: uuid[] }` containing every activity once |
| PATCH | `/rundowns/:id/live` | Body `{ status: pending \| ongoing \| completed \| skipped }` |
| POST | `/events/:id/schedule/generate` | Body `{ availability?: [{ resource, starts_at, ends_at }] }`; stores a preview generation, returns generation object |
| GET | `/events/:id/schedule/generations` | Array of recent generations (`limit`, `page`) |
| POST | `/schedule/generations/:id/apply` | Requires `manage`; applies only a valid, non-stale preview |
| POST | `/events/:id/schedule/validate` | Validates stored scheduled times; returns `{ valid, conflicts }` |

Scheduling never applies or publishes automatically. Generation stores `result` with
`items`, `conflicts`, `warnings`, `unscheduled`, `valid`, `total_minutes`, and `algorithm_version`.

## Automation

| Method | Path | Notes |
|---|---|---|
| GET | `/automation/status` | Authenticated; reports whether database reminders are scheduled |
| POST | `/events/:id/automation/preparation/preview` | `write`; body `{ template: "wedding" or "general" }`; returns event revision, tasks, existing/overdue flags, warnings |
| POST | `/events/:id/automation/preparation/apply` | `write`; body `{ template, expected_revision }`; inserts missing tasks atomically and preserves existing tasks |
| POST | `/events/:id/schedule/reschedule` | `write`; body `{ not_before, availability? }`; stores a preview including `changes` with before/after times and minute shifts |

Rescheduling reuses the last applied availability configuration by default. Approval
uses the existing `/schedule/generations/:id/apply` endpoint. Task deadlines use the
event timezone. New tasks are assigned to the approving caller. Existing tasks are
not overwritten, including when a template is applied repeatedly.

## Operations

All lists below return the standard paginated `Page` shape unless noted.

| Resource | Endpoints | Permission |
|---|---|---|
| Sessions | `GET/POST /events/:id/sessions`, `PATCH/DELETE /sessions/:id` | read / write |
| Tasks | `GET/POST /events/:id/tasks`, `PATCH/DELETE /tasks/:id` | read / write (assignee may update own status) |
| Checklists | `GET/POST /events/:id/checklists`, `PATCH/DELETE /checklists/:id` | read / write |
| Budgets | `GET/POST /events/:id/budgets`, `PATCH/DELETE /budgets/:id` | finance |
| Expenses | `GET/POST /events/:id/expenses`, `PATCH/DELETE /expenses/:id` | finance; create is idempotent by `idempotency_key` |
| Budget summary | `GET /events/:id/budget-summary` | finance; returns `{ estimated, actual, paid, remaining, outstanding }` |
| Vendors | `GET/POST /events/:id/vendors`, `PATCH/DELETE /vendors/:id` | contacts |
| Guests | `GET/POST /events/:id/guests`, `PATCH/DELETE /guests/:id` | contacts |
| Activity logs | `GET /events/:id/activity-logs` | manage |
| Dashboard | `GET /dashboard/overview` | counts: total/upcoming/active/completed events, pending/overdue tasks |
| Calendar | `GET /calendar?from=<ISO>&to=<ISO>` | range up to 400 days; returns `{ events, tasks, expenses }` filtered by RLS |
| Notifications | `GET /notifications` (Page), `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | own notifications only |

The calendar endpoint returns expense deadlines only when the caller has `finance` access,
and tasks according to task read access.

## Error response

```json
{
  "statusCode": 400,
  "code": "HTTP_400",
  "message": ["validation message"],
  "requestId": "generated UUID",
  "timestamp": "ISO timestamp"
}
```

Every API response has `X-Request-Id`. Unexpected errors return a generic message; raw
Supabase errors and stack traces are not returned. Global rate limiting is in-process.
