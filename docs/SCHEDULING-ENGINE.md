# Scheduling engine — planned Phase 4

No scheduling engine or scheduling endpoint exists in Phase 0.

The future engine must use deterministic dependency sorting, fixed interval
reservation, and constraint validation. Preserve duration, fixed times, buffers,
dependencies, required activities, and event boundaries. Detect PIC, vendor, and
resource conflicts. Report every unscheduled activity and failure reason.

Generation and rescheduling produce previews with an algorithm version. They must
not replace or publish approved schedules without explicit user approval. Resolve
the boundary-exception requirement described in ARCHITECTURE.md before implementation.
