import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { ENVIRONMENT,type Environment } from '../src/config/environment';
import { SupabaseService } from '../src/supabase/supabase.service';

test('automation API verifies identity and permissions, previews tasks, and rejects stale approval',async()=>{
  const environment:Environment={nodeEnv:'test',port:3001,webOrigin:'http://localhost:3000',supabaseUrl:'https://example.supabase.co',supabasePublishableKey:'sb_publishable_test_only'};
  const eventId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  let queries=0,applied=0;
  const event={id:eventId,starts_at:'2027-07-01T02:00:00Z',ends_at:'2027-07-01T08:00:00Z',timezone:'Asia/Jakarta',revision:7};
  const fixture=await Test.createTestingModule({imports:[AppModule]})
    .overrideProvider(ENVIRONMENT).useValue(environment)
    .overrideProvider(SupabaseService).useValue({forAccessToken:(token:string)=>({
      auth:{getUser:async()=>token==='invalid'?{data:{user:null},error:{message:'invalid'}}:{data:{user:{id:'11111111-1111-4111-8111-111111111111'}},error:null}},
      rpc:async(name:string)=>{
        if(name==='event_permissions')return {data:{read:true,write:token==='owner',manage:token==='owner'},error:null};
        if(name==='apply_preparation'){applied++;return {data:9,error:null};}
        throw new Error('Unexpected RPC');
      },
      from:(table:string)=>{
        queries++;
        if(table==='events')return {select:()=>({eq:()=>({single:async()=>({data:event,error:null})})})};
        if(table==='tasks')return {select:()=>({eq:()=>({in:async()=>({data:[{automation_key:'preparation:v1:venue',title:'Venue saya',due_at:null,priority:'normal'}],error:null})})})};
        throw new Error('Unexpected table');
      },
    })}).compile();
  const app=fixture.createNestApplication({logger:false});configureApp(app);await app.listen(0,'127.0.0.1');const base=await app.getUrl();
  const post=(path:string,token:string|undefined,body:object)=>fetch(`${base}/api/v1/${path}`,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
  try{
    const previewPath=`events/${eventId}/automation/preparation/preview`;
    assert.equal((await post(previewPath,undefined,{template:'wedding'})).status,401);
    assert.equal((await post(previewPath,'invalid',{template:'wedding'})).status,401);
    assert.equal((await post(previewPath,'staff',{template:'wedding'})).status,403);
    assert.equal((await post(`events/${eventId}/schedule/reschedule`,'staff',{not_before:'2027-07-01T03:00:00Z'})).status,403);
    assert.equal(queries,0,'unauthorized roles never read event or task data');
    const preview=await post(previewPath,'owner',{template:'wedding'});
    assert.equal(preview.status,201);
    const body=await preview.json() as {event_revision:number;items:{title:string;due_at:string|null;exists:boolean}[]};
    assert.equal(body.event_revision,7);assert.equal(body.items.length,9);assert.equal(applied,0,'preview does not create tasks');
    assert.equal(body.items[0].title,'Venue saya');assert.equal(body.items[0].due_at,null);assert.equal(body.items[0].exists,true,'preview displays saved edits rather than replacing them with template defaults');
    assert.equal((await post(previewPath,'owner',{template:'unknown'})).status,400);
    const applyPath=`events/${eventId}/automation/preparation/apply`;
    assert.equal((await post(applyPath,'owner',{template:'wedding',expected_revision:6})).status,409);
    assert.equal(applied,0);
    assert.equal((await post(applyPath,'owner',{template:'wedding',expected_revision:7})).status,201);
    assert.equal(applied,1);
  }finally{await app.close();}
});
