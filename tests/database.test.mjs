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
