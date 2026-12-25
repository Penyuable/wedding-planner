import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Activity } from '@wedding/api-contracts';
import { generateSchedule,validateSchedule } from '../src/scheduling/engine';
import { previewReschedule } from '../src/scheduling/reschedule';
import { preparationDeadline } from '../src/scheduling/preparation';

const starts_at='2027-01-01T01:00:00.000Z',ends_at='2027-01-01T05:00:00.000Z';
const activity=(id:string,values:Partial<Activity>={}):Activity=>({id,event_id:'event',title:id,duration_minutes:30,priority:50,required:true,fixed_start:null,starts_at:null,ends_at:null,buffer_minutes:0,transition_minutes:0,dependencies:[],resources:[],pic:'',vendor:'',location:'',notes:'',sort_order:0,status:'pending',actual_start:null,actual_end:null,...values});

test('schedule output is deterministic under input permutation',()=>{
  const activities=[activity('a'),activity('b')];
  const first=generateSchedule({starts_at,ends_at,activities});
  assert.equal(first.valid,true);
  assert.deepEqual(first,generateSchedule({starts_at,ends_at,activities:[...activities].reverse()}));
});
test('dependencies retain buffers and location transition time',()=>{
  const result=generateSchedule({starts_at,ends_at,activities:[activity('a',{buffer_minutes:10,transition_minutes:5}),activity('b',{dependencies:['a']})]});
  assert.equal(result.valid,true);assert.equal(result.items[1].starts_at,'2027-01-01T01:45:00.000Z');
});
test('fixed starts remain unchanged',()=>{
  const result=generateSchedule({starts_at,ends_at,activities:[activity('fixed',{fixed_start:'2027-01-01T03:00:00Z'}),activity('other')]});
  assert.equal(result.valid,true);assert.equal(result.items.find(item=>item.activity_id==='fixed')?.starts_at,'2027-01-01T03:00:00.000Z');
});
test('cycles and missing dependencies are reported without dropping mandatory activities',()=>{
  const cycle=generateSchedule({starts_at,ends_at,activities:[activity('a',{dependencies:['b']}),activity('b',{dependencies:['a']})]});
  assert.equal(cycle.valid,false);assert.equal(cycle.unscheduled.length,2);
  const missing=generateSchedule({starts_at,ends_at,activities:[activity('a',{dependencies:['missing']})]});
  assert.equal(missing.unscheduled.length,1);assert.equal(missing.valid,false);
});
test('insufficient event duration reports the mandatory activity and reason',()=>{
  const result=generateSchedule({starts_at,ends_at,activities:[activity('long',{duration_minutes:300})]});
  assert.equal(result.valid,false);assert.equal(result.unscheduled[0].required,true);assert.ok(result.unscheduled[0].reason);
});
test('fixed PIC, vendor, resources, and shared user identity conflicts are detected',()=>{
  for(const resource of [{pic:'Alice'},{vendor:'Vendor'},{resources:['Stage']},{pic_user_id:'alice'}]){
    const result=generateSchedule({starts_at,ends_at,activities:[activity('a',{fixed_start:starts_at,...resource}),activity('b',{fixed_start:starts_at,...resource})]});
    assert.equal(result.valid,false);assert.ok(result.conflicts.some(conflict=>conflict.includes('bertabrakan')));
  }
  const crossRole=generateSchedule({starts_at,ends_at,activities:[activity('a',{fixed_start:starts_at,pic_user_id:'alice'}),activity('b',{fixed_start:starts_at,vendor_user_id:'alice'})]});
  assert.equal(crossRole.valid,false);
});
test('resource availability shifts the start and invalid windows are rejected',()=>{
  const result=generateSchedule({starts_at,ends_at,activities:[activity('a',{pic:'Alice'})],availability:[{resource:'pic:alice',starts_at:'2027-01-01T02:00:00Z',ends_at:'2027-01-01T03:00:00Z'}]});
  assert.equal(result.valid,true);assert.equal(result.items[0].starts_at,'2027-01-01T02:00:00.000Z');
  assert.equal(generateSchedule({starts_at,ends_at,activities:[],availability:[{resource:'x',starts_at:ends_at,ends_at:starts_at}]}).valid,false);
});
test('outside boundaries, zero and negative durations fail while empty activities are valid',()=>{
  for(const change of [{duration_minutes:0},{duration_minutes:-1},{fixed_start:'2026-12-31T23:00:00Z'}])assert.equal(generateSchedule({starts_at,ends_at,activities:[activity('a',change)]}).valid,false);
  assert.equal(generateSchedule({starts_at,ends_at,activities:[]}).valid,true);
});
test('duration changes, unknown activities and missing required activities fail validation',()=>{
  const conflicts=validateSchedule({starts_at,ends_at,activities:[activity('a'),activity('b')]},[{activity_id:'a',starts_at,ends_at:'2027-01-01T01:10:00Z'}]);
  assert.ok(conflicts.length>=2);
});
test('optional activities that do not fit are explicitly reported',()=>{
  const result=generateSchedule({starts_at,ends_at,activities:[activity('a',{duration_minutes:240}),activity('optional',{required:false})]});
  assert.equal(result.valid,true);assert.equal(result.unscheduled.length,1);assert.equal(result.warnings.length,1);
});
test('rescheduling preserves started activities, shifts pending work, and never mutates input',()=>{
  const activities=[activity('current',{status:'ongoing',starts_at,ends_at:'2027-01-01T01:30:00Z',actual_start:'2027-01-01T01:15:00Z'}),activity('next',{starts_at:'2027-01-01T01:30:00Z',ends_at:'2027-01-01T02:00:00Z',dependencies:['current']})];
  const before=JSON.stringify(activities);
  const preview=previewReschedule({starts_at,ends_at,activities},'2027-01-01T02:00:00Z');
  assert.equal(preview.valid,true);assert.equal(preview.items.find(item=>item.activity_id==='current')?.starts_at,starts_at);
  assert.equal(preview.items.find(item=>item.activity_id==='next')?.starts_at,'2027-01-01T02:00:00.000Z');
  assert.equal(preview.changes.length,1);assert.equal(preview.changes[0].shift_minutes,30);
  assert.equal(JSON.stringify(activities),before);
});
test('rescheduling flags elapsed fixed times instead of moving them',()=>{
  const result=previewReschedule({starts_at,ends_at,activities:[activity('fixed',{fixed_start:starts_at})]},'2027-01-01T02:00:00Z');
  assert.equal(result.valid,false);assert.equal(result.items[0].starts_at,starts_at);
});
test('rescheduling leaves later activities at their original start when they still fit',()=>{
  const result=previewReschedule({starts_at,ends_at,activities:[activity('later',{starts_at:'2027-01-01T03:00:00Z',ends_at:'2027-01-01T03:30:00Z'})]},'2027-01-01T02:00:00Z');
  assert.equal(result.valid,true);assert.equal(result.items[0].starts_at,'2027-01-01T03:00:00.000Z');assert.equal(result.changes.length,0);
});
test('preparation deadlines use local calendar dates across DST',()=>{
  assert.equal(preparationDeadline('2027-01-01T02:00:00Z',7,'Asia/Jakarta'),'2026-12-25T02:00:00.000Z');
  assert.equal(preparationDeadline('2027-03-15T13:00:00Z',7,'America/New_York'),'2027-03-08T14:00:00.000Z');
  assert.throws(()=>preparationDeadline('invalid',7,'Asia/Jakarta'));
  assert.throws(()=>preparationDeadline(starts_at,-1,'Asia/Jakarta'));
});
