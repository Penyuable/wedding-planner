# Wedding Rundown & Event Planner

Setiap Acara, Terencana dengan Lebih Baik.

## Current scope

Phase 0 foundation: Next.js App Router web, NestJS modular API, shared TypeScript
contracts, Supabase client factory, configuration validation, health checks, and a
local profiles migration with RLS tests. Authentication, organizations, event data,
scheduling, and Flutter are **not implemented**. No migration has been applied to the
hosted project by this implementation.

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
Populate the matching public values in `apps/web/.env.local` for Phase 1. No secret or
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

`test` compiles API tests and runs HTTP integration tests plus a real, embedded
PostgreSQL migration/RLS test using PGlite. The test's auth schema and identities are
isolated fixtures, never production records. This does not replace testing against
a dedicated Supabase staging database.

## Layout

- `apps/web`: presentation and server-side API communication.
- `apps/api`: REST API and backend integrations. Domain modules are added as implemented.
- `apps/mobile`: mobile implementation scope; no Flutter application yet.
- `packages/api-contracts`: shared response types, imported as types only.
- `supabase/migrations`: versioned SQL; see `docs/ERD.md` before applying.
- `supabase/seed`: development data policy; no seed records yet.
- `docs`: architecture, API, database, and scheduling notes.
- `PRD.md`: canonical requirements; preserved in its original location.

## Security boundaries

Only public health checks exist in Phase 0. No business or user data routes exist.
Authentication guards, organization/event authorization, invitation flows, and profile
provisioning must be implemented and tested in Phase 1 before exposing protected data.
The Supabase client factory uses caller-scoped access tokens and publishable keys;
it never bypasses RLS. Do not share a mutable Supabase session across users.

The readiness endpoint verifies **Supabase Auth connectivity only**, not database
schema, grants, RLS, or production readiness. Logs/errors never return upstream bodies
or credentials. Global rate limiting is in-process; multiple API replicas will need
a shared limiter before production. Configure a trusted proxy deliberately before
deploying behind one. Swagger is disabled in production.

## Next work

Phase 1: Supabase Auth, email verification, profiles, organizations, memberships,
invitations, and backend permission enforcement. Later phases follow the supplied
master prompt. See `docs/ARCHITECTURE.md` for constraints and known requirement gaps.
