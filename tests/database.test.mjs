import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('profile migration preserves data integrity and isolates users with RLS', async () => {
  const db = new PGlite();
  try {
    // Supabase's auth schema/roles are supplied by the platform, simulated only in this isolated test.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema public, auth to authenticated, anon;
      grant execute on function auth.uid() to authenticated;
    `);
    await db.exec(await readFile(new URL('../supabase/migrations/20261225000100_profiles.sql', import.meta.url), 'utf8'));
    const alice = '11111111-1111-4111-8111-111111111111';
    const bob = '22222222-2222-4222-8222-222222222222';
    await assert.rejects(db.query('insert into public.profiles(id) values ($1)', [alice]), /foreign key/);
    await db.query('insert into auth.users(id) values ($1), ($2)', [alice, bob]);
    await db.query("insert into public.profiles(id, display_name) values ($1, 'Alice'), ($2, 'Bob')", [alice, bob]);
    await db.exec('set role anon');
    await assert.rejects(db.query('select * from public.profiles'), /permission denied/);
    await db.exec('reset role; set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [alice]);
    const visible = await db.query('select id from public.profiles');
    assert.deepEqual(visible.rows, [{ id: alice }]);
    const update = await db.query("update public.profiles set display_name = 'New name' where id = $1 returning display_name", [alice]);
    assert.equal(update.rows[0].display_name, 'New name');
    const deniedUpdate = await db.query("update public.profiles set display_name = 'Hacked' where id = $1 returning id", [bob]);
    assert.equal(deniedUpdate.rows.length, 0);
    await assert.rejects(db.query('update public.profiles set id = $1', [bob]), /permission denied/);
    await assert.rejects(db.query('update public.profiles set created_at = now()'), /permission denied/);
    await assert.rejects(db.query("update public.profiles set display_name = repeat('x', 101)"), /check constraint/);
    await assert.rejects(db.query('delete from public.profiles'), /permission denied/);
    await assert.rejects(db.query('insert into public.profiles(id) values ($1)', [alice]), /permission denied/);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [bob]);
    assert.deepEqual((await db.query('select display_name from public.profiles')).rows, [{ display_name: 'Bob' }]);
    await db.exec('reset role');
    await db.query('delete from auth.users where id = $1', [alice]);
    assert.equal((await db.query('select id from public.profiles where id = $1', [alice])).rows.length, 0);
  } finally { await db.close(); }
});

test('all migrations support owner event duplication without leaking access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $$;
      grant usage on schema public, auth to authenticated, anon;
      grant execute on function auth.uid(), auth.jwt() to authenticated;
    `);
    for (const file of [
      '20261225000100_profiles.sql', '20261225000200_organizations_events.sql',
      '20261225000300_rundown_scheduling.sql', '20261225000400_operations.sql', '20261225000500_duplicate_event.sql',
    ]) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8'));
    }
    const alice = '33333333-3333-4333-8333-333333333333';
    const bob = '44444444-4444-4444-8444-444444444444';
    await db.query("insert into auth.users(id, email, raw_user_meta_data) values ($1, 'alice@example.com', '{\"display_name\":\"Alice\"}'), ($2, 'bob@example.com', '{}')", [alice, bob]);
    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [alice, JSON.stringify({ email: 'alice@example.com' })]);
    const org = (await db.query("select public.create_organization('Studio Alice') as id")).rows[0].id;
    await db.query(
      "insert into public.events(organization_id, name, starts_at, ends_at, venue) values ($1, 'Pernikahan Alice', '2026-12-30T01:00:00Z', '2026-12-30T10:00:00Z', 'Balai')",
      [org],
    );
    const event = (await db.query("select id from public.events where organization_id = $1 and name = 'Pernikahan Alice'", [org])).rows[0].id;
    const first = (await db.query("insert into public.rundowns(event_id, title, duration_minutes, required, sort_order, resources, pic, fixed_start, starts_at) values ($1, 'Akad', 60, true, 0, '{sound}', 'Andi', '2026-12-30T01:00:00Z', '2026-12-30T01:00:00Z') returning id", [event])).rows[0].id;
    await db.query("insert into public.rundowns(event_id, title, duration_minutes, required, sort_order, dependencies, buffer_minutes) values ($1, 'Resepsi', 120, true, 1, $2, 10)", [event, [first]]);
    const task = (await db.query("insert into public.tasks(event_id, title, priority, assigned_to) values ($1, 'Konfirmasi katering', 'high', 'Andi') returning id", [event])).rows[0].id;
    await db.query("insert into public.task_checklists(event_id, task_id, title, completed) values ($1, $2, 'Cek menu', true)", [event, task]);
    await db.query("insert into public.budgets(event_id, category, estimated) values ($1, 'Katering', 5000000)", [event]);
    await db.query("insert into public.vendors(event_id, name, category) values ($1, 'Katering Sejahtera', 'Catering')", [event]);
    await db.query("insert into public.guests(event_id, name, rsvp, guests_count, table_name) values ($1, 'Budi', 'confirmed', 2, 'Meja 1')", [event]);
    await db.query("insert into public.expenses(event_id, title, category, amount, paid_amount) values ($1, 'DP katering', 'Katering', 1000000, 500000)", [event]);

    const copyId = (await db.query('select public.duplicate_event($1) as id', [event])).rows[0].id;
    assert.notEqual(copyId, event);
    const copied = (await db.query('select name, status, organization_id from public.events where id = $1', [copyId])).rows[0];
    assert.deepEqual(copied, { name: 'Pernikahan Alice (Salinan)', status: 'draft', organization_id: org });
    const activities = (await db.query('select id, title, duration_minutes, starts_at, ends_at, fixed_start, status, dependencies, resources, buffer_minutes from public.rundowns where event_id = $1 order by sort_order', [copyId])).rows;
    assert.equal(activities.length, 2);
    assert.equal(activities[0].title, 'Akad');
    assert.equal(activities[0].starts_at, null);
    assert.equal(activities[0].fixed_start, null);
    assert.equal(activities[0].status, 'pending');
    assert.deepEqual(activities[0].resources, ['sound']);
    assert.deepEqual(activities[1].dependencies, [activities[0].id]);
    assert.equal(activities[1].buffer_minutes, 10);
    const copiedTasks = (await db.query('select id, title, status, priority, assigned_to from public.tasks where event_id = $1', [copyId])).rows;
    assert.deepEqual(copiedTasks.map(({ title, status, priority, assigned_to }) => ({ title, status, priority, assigned_to })), [{ title: 'Konfirmasi katering', status: 'todo', priority: 'high', assigned_to: 'Andi' }]);
    const checklists = (await db.query('select task_id, title, completed from public.task_checklists where event_id = $1', [copyId])).rows;
    assert.deepEqual(checklists, [{ task_id: copiedTasks[0].id, title: 'Cek menu', completed: true }]);
    assert.equal((await db.query('select count(*)::int as count from public.budgets where event_id = $1', [copyId])).rows[0].count, 1);
    assert.equal((await db.query('select count(*)::int as count from public.vendors where event_id = $1', [copyId])).rows[0].count, 1);
    assert.equal((await db.query("select rsvp from public.guests where event_id = $1", [copyId])).rows[0].rsvp, 'pending');
    assert.equal((await db.query('select count(*)::int as count from public.expenses where event_id = $1', [copyId])).rows[0].count, 0);
    assert.equal((await db.query('select count(*)::int as count from public.rundowns where event_id = $1', [event])).rows[0].count, 2);

    await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [bob, JSON.stringify({ email: 'bob@example.com' })]);
    await assert.rejects(db.query('select public.duplicate_event($1)', [event]), /Forbidden/);
    await db.exec('reset role');
    assert.equal((await db.query('select count(*)::int as count from public.events where organization_id = $1', [org])).rows[0].count, 2);
  } finally { await db.close(); }
});
