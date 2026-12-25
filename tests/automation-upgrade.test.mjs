import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { buildAutomationUpgrade } from '../scripts/build-automation-upgrade.mjs';

test('manual automation upgrade preserves existing records, enables features, and rejects a second run safely',async()=>{
  const db=new PGlite();
  try{
    await db.exec(`create role anon;create role authenticated;create schema auth;
      create table auth.users(id uuid primary key,raw_user_meta_data jsonb not null default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      grant usage on schema public,auth to anon,authenticated;grant execute on function auth.uid(),auth.jwt() to authenticated;`);
    for(const name of ['20261225000100_profiles.sql','20261225000200_organizations_events.sql','20261225000300_rundown_scheduling.sql','20261225000400_operations.sql','20261225000500_duplicate_event.sql'])
      await db.exec(await readFile(new URL(`../supabase/migrations/${name}`,import.meta.url),'utf8'));
    const user='11111111-1111-4111-8111-111111111111';
    await db.query('insert into auth.users(id) values($1)',[user]);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
    const organization=(await db.query("select public.create_organization('Existing Organizer') as id")).rows[0].id;
    const event=(await db.query("insert into public.events(organization_id,name,starts_at,ends_at) values($1,'Existing Wedding','2027-01-01T01:00:00Z','2027-01-01T05:00:00Z') returning id",[organization])).rows[0].id;
    const task=(await db.query("insert into public.tasks(event_id,title,notes) values($1,'Existing task','Manual notes') returning id",[event])).rows[0].id;
    const upgrade=await buildAutomationUpgrade();
    assert.equal(upgrade,await readFile(new URL('../supabase/upgrade-automation.sql',import.meta.url),'utf8'),'generated upgrade must match migration sources');
    await db.exec(upgrade);
    assert.deepEqual((await db.query('select title,notes,automation_key from public.tasks where id=$1',[task])).rows,[{title:'Existing task',notes:'Manual notes',automation_key:null}]);
    await db.exec('set role authenticated');
    assert.equal((await db.query('select public.automation_status() as status')).rows[0].status.task_reminders_scheduled,false);
    await db.exec('reset role');
    await assert.rejects(db.exec(upgrade),/already installed or partially migrated/);
    await db.exec('rollback');
    assert.equal((await db.query('select count(*)::int as count from public.tasks where id=$1',[task])).rows[0].count,1);
  }finally{await db.close();}
});
