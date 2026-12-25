# Database foundation

## Migrations

| Migration | Contents |
|---|---|
| `20261225000100_profiles.sql` | `profiles` linked to `auth.users`, own-row select/update RLS |
| `20261225000200_organizations_events.sql` | `organizations`, `organization_members`, `events`, `event_members`, `invitations`; owner/event access helpers, `create_organization`, `event_permissions`, `accept_invitation` |
| `20261225000300_rundown_scheduling.sql` | `event_sessions`, `rundowns`, `schedule_generations`; validation/revision triggers, `reorder_rundown`, `apply_schedule` |
| `20261225000400_operations.sql` | `tasks`, `task_checklists`, `budgets`, `expenses`, `vendors`, `guests`, `activity_logs`, `notifications`; audit triggers, task assignment notification, `budget_summary` |
| `20261225000500_duplicate_event.sql` | `duplicate_event(source_id)` owner-only duplication of planning structure |

## Main relationships

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "id"
  AUTH_USERS ||--o{ ORGANIZATION_MEMBERS : "user_id"
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : "organization_id"
  ORGANIZATIONS ||--o{ EVENTS : "organization_id"
  EVENTS ||--o{ EVENT_MEMBERS : "event_id"
  EVENTS ||--o{ EVENT_SESSIONS : "event_id"
  EVENTS ||--o{ RUNDOWNS : "event_id"
  EVENTS ||--o{ SCHEDULE_GENERATIONS : "event_id"
  EVENTS ||--o{ TASKS : "event_id"
  TASKS ||--o{ TASK_CHECKLISTS : "task_id"
  EVENTS ||--o{ BUDGETS : "event_id"
  EVENTS ||--o{ EXPENSES : "event_id"
  EVENTS ||--o{ VENDORS : "event_id"
  EVENTS ||--o{ GUESTS : "event_id"
  EVENTS ||--o{ ACTIVITY_LOGS : "event_id"
  EVENTS ||--o{ NOTIFICATIONS : "event_id"
  ORGANIZATIONS ||--o{ INVITATIONS : "organization_id"
```

## Important constraints

- `rundowns` store planned/actual times separately. `validate_rundown` keeps planned end equal
  to start + duration, rejects cyclic or unknown dependencies, rejects times outside event
  boundaries, and requires fixed-time activities to stay at `fixed_start`.
- `apply_schedule` re-validates a generation against the current event revision, required
  activities, dependencies, buffers, boundaries, and resource conflicts before applying times.
- Financial amounts use numeric(16,2). Expenses use a unique idempotency key per event.
- RLS is enabled on all business tables. API requests use the caller-scoped Supabase client,
  never a service-role key. Backend permission checks add explicit `event_access` levels:
  `read`, `write`, `manage`, `finance`, `contacts`.
- Audit triggers write `activity_logs` for tasks, checklists, budgets, expenses, vendors,
  guests, and rundowns. Activity log reads are limited to `manage`.
- All migrations include their own grants, policies, functions, triggers, and indexes.

## Hosted application procedure

Do not apply the migrations blindly. The existing hosted schema and history are unknown.

1. Use an authorized database connection/CLI session to inspect tables, columns, grants,
   policies, triggers, relationships, and migration history in the existing project.
2. Reconcile any existing objects with these migrations. The SQL deliberately fails on
   existing objects instead of silently accepting incompatible schema.
3. Review backups and test the migration in a separate staging environment.
4. Apply through the team's migration process only after reconciliation.
5. Verify policies with two real authenticated users and an anonymous request.

The supplied publishable key cannot administer schema. No remote schema changes are
included by this repository. `tests/database.test.mjs` verifies all five migrations and
duplication permissions against an isolated embedded PostgreSQL instance (PGlite); this
does not replace testing against a dedicated Supabase staging database.
