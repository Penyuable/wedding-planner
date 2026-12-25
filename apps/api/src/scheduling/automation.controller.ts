import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards, ConflictException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Activity, EventRecord } from '@wedding/api-contracts';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { dbResult, requireEvent } from '../common/database';
import { ApplyPreparationDto, PreparationDto, RescheduleDto } from './automation.dto';
import { preparationDeadline, preparationTemplates } from './preparation';
import { previewReschedule } from './reschedule';
import type { Availability } from './engine';

@ApiTags('Automation') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class AutomationController {
  @Get('automation/status')
  async status(@Req() request: AuthRequest) { return dbResult(await request.db.rpc('automation_status')); }

  @Post('events/:id/automation/preparation/preview')
  async preparation(@Req() request: AuthRequest,@Param('id',ParseUUIDPipe) id:string,@Body() body:PreparationDto) {
    await requireEvent(request.db,id,'write');
    const event=dbResult<EventRecord>(await request.db.from('events').select('*').eq('id',id).single());
    const existing=dbResult<{automation_key:string;title:string;due_at:string|null;priority:string}[]>(await request.db.from('tasks').select('automation_key,title,due_at,priority').eq('event_id',id).in('automation_key',preparationTemplates[body.template].map(task=>`preparation:v1:${task.key}`)));
    const savedTasks=new Map(existing.map(task=>[task.automation_key,task]));
    const items=preparationTemplates[body.template].map(task=>{
      const automation_key=`preparation:v1:${task.key}`;
      const saved=savedTasks.get(automation_key);
      const due_at=saved?saved.due_at:preparationDeadline(event.starts_at,task.days_before,event.timezone);
      return {title:saved?.title??task.title,priority:saved?.priority??task.priority,due_at,automation_key,exists:!!saved,overdue:!!due_at&&Date.parse(due_at)<Date.now()};
    });
    return {event_revision:event.revision,template:body.template,items,
      warnings:items.filter(task=>task.overdue&&!task.exists).map(task=>`${task.title}: deadline sudah lewat. Atur ulang setelah tugas dibuat.`)};
  }

  @Post('events/:id/automation/preparation/apply')
  async applyPreparation(@Req() request:AuthRequest,@Param('id',ParseUUIDPipe) id:string,@Body() body:ApplyPreparationDto) {
    const preview=await this.preparation(request,id,body);
    if(preview.event_revision!==body.expected_revision)throw new ConflictException('Acara berubah. Buat preview baru.');
    const inserted=dbResult<number>(await request.db.rpc('apply_preparation',{eid:id,expected_revision:body.expected_revision,items:preview.items}));
    return {inserted,message:`${inserted} tugas persiapan ditambahkan. Tugas yang sudah ada dipertahankan.`};
  }

  @Post('events/:id/schedule/reschedule')
  async reschedule(@Req() request:AuthRequest,@Param('id',ParseUUIDPipe) id:string,@Body() body:RescheduleDto) {
    await requireEvent(request.db,id,'write');
    const event=dbResult<EventRecord>(await request.db.from('events').select('*').eq('id',id).single());
    const activities=dbResult<Activity[]>(await request.db.from('rundowns').select('*').eq('event_id',id).order('sort_order').limit(501));
    if(activities.length>500)throw new ConflictException('Maksimum 500 kegiatan per penyusunan jadwal.');
    let availability=body.availability;
    if(availability===undefined){
      const previous=dbResult<{configuration:{availability?:Availability[]}}|null>(await request.db.from('schedule_generations').select('configuration').eq('event_id',id).not('applied_at','is',null).order('applied_at',{ascending:false}).limit(1).maybeSingle());
      availability=previous?.configuration?.availability??[];
    }
    if(!Array.isArray(availability)||availability.length>100||availability.some(window=>!window||typeof window.resource!=='string'||!Number.isFinite(Date.parse(window.starts_at))||!Number.isFinite(Date.parse(window.ends_at))||Date.parse(window.ends_at)<=Date.parse(window.starts_at)))
      throw new BadRequestException('Ketersediaan resource tidak valid. Periksa konfigurasi penjadwalan.');
    const result=previewReschedule({...event,activities,availability},body.not_before);
    return dbResult(await request.db.from('schedule_generations').insert({event_id:id,event_revision:event.revision,result,configuration:{...body,availability}}).select('*').single());
  }
}
