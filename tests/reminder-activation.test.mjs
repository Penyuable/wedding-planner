import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('reminder activation creates/resumes one matching job and preserves unrelated jobs',async()=>{
  const db=new PGlite();
  try{
    // pg_cron cannot run inside PGlite. This fixture verifies the activation SQL's
    // transaction/guard behavior against its documented API; not real cron execution.
    await db.exec(`create schema app_private;
      create function app_private.deliver_task_reminders() returns integer language sql as $$select 0$$;
      create schema cron;
      create table cron.job(jobid bigserial primary key,jobname text,schedule text,command text,
        username text default current_user,database text default current_database(),active boolean default true);
      create function cron.schedule(job_name text,job_schedule text,job_command text) returns bigint
      language plpgsql as $$declare result bigint;begin
        insert into cron.job(jobname,schedule,command) values(job_name,job_schedule,job_command) returning jobid into result;
        return result;end;$$;
      create function cron.alter_job(job_id bigint,schedule text default null,command text default null,
        database text default null,username text default null,active boolean default null) returns void
      language plpgsql as $$begin
        update cron.job j set schedule=coalesce(alter_job.schedule,j.schedule),active=coalesce(alter_job.active,j.active) where j.jobid=job_id;
      end;$$;`);
    const source=await readFile(new URL('../supabase/enable-task-reminders.sql',import.meta.url),'utf8');
    assert.ok(source.includes('create extension if not exists pg_cron with schema pg_catalog;'));
    const fixtureSql=source.replace('create extension if not exists pg_cron with schema pg_catalog;','-- Extension installation is unavailable in this isolated fixture.');
    await db.exec(fixtureSql);
    const first=(await db.query('select * from cron.job')).rows[0];
    assert.equal(first.active,true);assert.equal(first.schedule,'*/15 * * * *');
    await db.exec("update cron.job set active=false,schedule='0 0 * * *'");
    await db.exec(fixtureSql);
    assert.equal((await db.query('select count(*)::int as count from cron.job')).rows[0].count,1);
    assert.equal((await db.query('select jobid,active,schedule from cron.job')).rows[0].jobid,first.jobid);
    assert.equal((await db.query('select active from cron.job')).rows[0].active,true);
    await db.exec(fixtureSql);
    assert.equal((await db.query('select count(*)::int as count from cron.job')).rows[0].count,1);
    await db.exec("update cron.job set command='select 123',active=false");
    await assert.rejects(db.exec(fixtureSql),/different command, owner, or database/);
    await db.exec('rollback');
    assert.deepEqual((await db.query('select command,active from cron.job')).rows,[{command:'select 123',active:false}]);
  }finally{await db.close();}
});
