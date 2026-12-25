# Scheduling engine

`apps/api/src/scheduling/engine.ts` implements the deterministic rule-based engine
used by the API and the web Penjadwalan tab.

## Algorithm

1. Validate event boundaries and unique activity IDs.
2. Topologically order activities, breaking ties by required first, priority, sort order, ID.
3. Report activities in dependency cycles as unscheduled with a reason.
4. Validate durations, buffers, transitions, and dependency references.
5. Reserve fixed-time activities and reject fixed times outside event bounds.
6. Schedule remaining activities sequentially from event start, respecting prerequisites and
   their buffer/transition, resource availability windows, and intervals already occupied.
7. Apply buffer/transition between consecutive activities.
8. Validate the result: boundaries, duration, fixed time, dependencies, availability,
   PIC/vendor/resource overlaps, and unscheduled required activities.
9. Return `items`, `conflicts`, `warnings`, `unscheduled`, `valid`, `total_minutes`, and
   `algorithm_version: deterministic-v2`.

The engine never removes a required activity silently. Activities that cannot be placed are
returned in `unscheduled` with a reason, and required unscheduled activities make the result
invalid.

## Approval workflow

- `POST /events/:id/schedule/generate` stores a preview generation tied to the event revision.
- The web UI displays conflicts, warnings, unscheduled activities, and proposed times.
- `POST /schedule/generations/:id/apply` requires `manage` permission, a valid result, and
  the current event revision. It re-validates in SQL via `apply_schedule` before updating
  planned `starts_at` values.
- Stale previews or conflict-changing edits return `409` so the user must regenerate/review.
- No schedule is silently replaced or published.

## Known gaps

- Delay rescheduling is available in the Automation tab. It preserves started/fixed
  activities, keeps valid future activities from moving earlier, and shows a before/after
  preview. Duration edits remain explicit activity edits followed by schedule review.
- The engine schedules non-fixed activities sequentially rather than overlapping independent
  activities in parallel, matching the simple first release approach.
- Timezone-aware UI formatting is supported, while engine timestamps operate on absolute UTC
  instants derived from event boundaries.

## Tests

`apps/api/test/scheduling.test.ts` covers normal placement, fixed-time preservation,
dependencies, buffers/transitions, insufficient duration, optional unscheduled warnings,
PIC/vendor/resource conflicts, boundary violations, cycles, and empty activity lists.
