# Database foundation

## Local proposed migration

`supabase/migrations/20261225000100_profiles.sql` creates only:

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "id"
  PROFILES {
    uuid id PK,FK
    text display_name
    timestamptz created_at
    timestamptz updated_at
  }
```

`auth.users` is provided by Supabase. The primary key also indexes profile identity;
no duplicate index is needed. Deleting an auth user cascades to their profile.
The transaction creates the table, timestamp trigger, grants, and policies atomically.
Display names are limited to 100 characters. Profiles contain no role or permission
fields. They are not automatically created yet; provisioning belongs to Phase 1.

RLS allows authenticated users to read their own profile and update only its
`display_name`. Anonymous clients have no table privileges. Client inserts, deletes,
identity changes, and timestamp changes are denied. There is no service-role client.

## Hosted application procedure

Do not apply the migration blindly. The existing hosted schema and history are unknown.

1. Use an authorized database connection/CLI session to inspect tables, columns, grants,
   policies, triggers, relationships, and migration history in the existing project.
2. Reconcile any existing `profiles` table or function with this migration. The SQL
   deliberately fails on existing objects instead of silently accepting incompatible schema.
3. Review backups and test the migration in a separate staging environment.
4. Apply through the team's migration process only after reconciliation.
5. Verify policies with two real authenticated users and an anonymous request.

The supplied publishable key cannot administer schema. No remote schema changes are
included in Phase 0. All other PRD tables remain proposals, not implemented tables.
