# Architecture and Phase 0 decisions

Web (Next.js/React/Tailwind) and future Flutter clients use the same NestJS REST API.
Business calculations and permission checks belong in the API. npm workspaces avoid
adding a separate monorepo orchestrator. TypeScript contracts currently share response
shapes, not business logic or runtime classes.

The NestJS 11 modular foundation uses the Express adapter, DTO validation, explicit
CORS origin, Helmet, per-process throttling, request IDs, a 10-second observable
timeout, and sanitized error responses. Network requests to Supabase have a separate
5-second abort timeout. Add domain modules only with their actual implementations.
Successful responses use resource objects; errors use the shared `ApiErrorResponse`.

The UI follows PRD color tokens and Indonesian copy. The only page is an honest
foundation landing page with live API availability. It does not simulate a dashboard.
Button, input, and notice components are available for subsequent flows. Loading,
error, and not-found boundaries are present. Permission-denied states belong with
Phase 1 protected pages; there are no protected pages yet.

Supabase hosted schema and migration history have not been inspected with privileged
database access. A publishable key does not provide database administration privileges.
The proposed profiles migration must be reconciled with that schema before deployment.

## Requirement decisions still needed before relevant phases

- ESLint 9 is deprecated upstream but is retained for the current Next.js React/import
  plugin peer requirements and installed Node 22.15 runtime. npm audit reported zero
  vulnerabilities at installation. Upgrade lint tooling once its plugin dependencies
  support ESLint 10; the newest ESLint 10 transitive packages also require newer Node.

- PRD section 5 allows explicitly authorized preparation/teardown outside event bounds,
  while SKILL.md requires every activity inside bounds. Default to strict boundaries
  until the exception model is agreed before Phase 4.
- Basic rescheduling is P0 in MVP scope but P1 in its feature section. Implement the
  preview/approval workflow when Phase 4 is reached; no silent changes are allowed.
- The proposed model references `activity_id` without a complete activity schema.
  Resolve activity identity, dependencies, resources, and sessions before Phase 3 migrations.
- Production backup, deployment target, email delivery, monitoring, and Supabase
  environment separation remain unconfigured.

## References

- [Next.js installation](https://nextjs.org/docs/app/getting-started/installation)
- [NestJS 11 foundation](https://docs.nestjs.com/v11/first-steps)
- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
