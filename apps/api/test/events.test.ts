import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AuthRequest } from '../src/auth/auth.guard';
import { EventsController } from '../src/events/events.controller';

test('event creation inserts without RETURNING then reads the committed row', async () => {
  let inserted: Record<string, unknown> | undefined;
  let returningUsed = false;
  const db = {
    from(table: string) {
      if (table === 'organization_members') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { role: 'owner' }, error: null }),
              }),
            }),
          }),
        };
      }
      return {
        insert(payload: Record<string, unknown>) {
          inserted = payload;
          const result = Promise.resolve({ data: null, error: null }) as Promise<{ data: null; error: null }> & { select?: () => never };
          result.select = () => {
            returningUsed = true;
            throw new Error('INSERT ... RETURNING is incompatible with the events_read policy');
          };
          return result;
        },
        select: () => ({
          eq: () => ({
            single: async () => ({ data: inserted, error: null }),
          }),
        }),
      };
    },
  };
  const request = {
    user: { id: '33333333-3333-4333-8333-333333333333' },
    db,
  } as unknown as AuthRequest;
  const controller = new EventsController();
  const created = await controller.create(request, {
    organization_id: '11111111-1111-4111-8111-111111111111',
    name: 'New Year',
    starts_at: '2026-12-31T07:00:00.000Z',
    ends_at: '2027-01-01T01:20:00.000Z',
  });
  assert.equal(returningUsed, false);
  assert.ok(inserted);
  assert.match(String(inserted.id), /^[0-9a-f-]{36}$/);
  assert.equal((created as unknown as Record<string, unknown>).id, inserted.id);
});
