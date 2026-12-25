# API v1 — Phase 0

Base URL: `/api/v1`. No auth, organization, event, or scheduling routes are implemented.

| Method | Path | Access | Result |
|---|---|---|---|
| GET | `/health` | Public | `200 { "status": "ok" }` if the API process responds |
| GET | `/health/ready` | Public | `200 { "status": "ok", "services": { "supabaseAuth": "reachable" } }` if Supabase Auth settings responds correctly |
| GET | `/docs` | Non-production only | Swagger UI |
| GET | `/docs-json` | Non-production only | OpenAPI specification |

Readiness returns `503` on upstream errors/timeouts/unexpected responses. It does not
query business tables or confirm migration state. Requests are limited to 60 per
minute per IP and controller handler in one API process; excess requests return 429.
Business endpoints will require authentication and explicit authorization in later phases.

Error response:

```json
{
  "statusCode": 400,
  "code": "HTTP_400",
  "message": ["validation message"],
  "requestId": "generated UUID",
  "timestamp": "ISO timestamp"
}
```

Every API response has `X-Request-Id`. Unexpected errors return a generic message;
raw Supabase errors and stack traces are not returned. HTTP methods and origins are
restricted by CORS for browsers. CORS is not an authorization mechanism.

DTO validation rejects unrecognized properties and transforms declared values.
Pagination, filtering, sorting, idempotency, and authorization will be implemented
with the relevant business endpoints, rather than exposing unused placeholder routes.
