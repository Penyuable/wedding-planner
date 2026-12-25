import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Activity, EventRecord, ScheduleGeneration } from '@wedding/api-contracts';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { dbResult, requireEvent } from '../common/database';
import { PaginationDto, pageRange } from '../common/pagination.dto';
import { ActivityDto, GenerateDto, LiveActivityDto, ReorderDto, UpdateActivityDto } from './rundowns.dto';
import { generateSchedule, validateSchedule } from '../scheduling/engine';

@ApiTags('Rundown') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class RundownsController {
  @Get('events/:id/rundowns')
  async list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    await requireEvent(request.db, id);
    const result = await request.db.from('rundowns').select('*', { count: 'exact' }).eq('event_id', id).order('sort_order').order('id').range(...pageRange(query));
    return { items: dbResult(result), total: result.count ?? 0, page: query.page, limit: query.limit };
  }
  @Post('events/:id/rundowns')
  async create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ActivityDto) {
    await requireEvent(request.db, id, 'write');
    return dbResult(await request.db.from('rundowns').insert({ ...body, event_id: id }).select('*').single());
  }
  @Patch('rundowns/:id')
  async update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateActivityDto) {
    const existing = dbResult<Activity>(await request.db.from('rundowns').select('*').eq('id', id).single());
    await requireEvent(request.db, existing.event_id, 'write');
    return dbResult(await request.db.from('rundowns').update(body).eq('id', id).select('*').single());
  }
  @Delete('rundowns/:id')
  async remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    const activity = dbResult<Activity>(await request.db.from('rundowns').select('*').eq('id', id).single());
    await requireEvent(request.db, activity.event_id, 'write');
    const dependents = dbResult<Activity[]>(await request.db.from('rundowns').select('id').eq('event_id', activity.event_id).contains('dependencies', [id]));
    if (dependents.length) throw new BadRequestException('Hapus dependency pada kegiatan lain terlebih dahulu.');
    dbResult(await request.db.from('rundowns').delete().eq('id', id)); return { success: true };
  }
  @Patch('events/:id/rundowns/reorder')
  async reorder(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ReorderDto) {
    await requireEvent(request.db, id, 'write');
    dbResult(await request.db.rpc('reorder_rundown', { eid: id, activity_ids: body.ids })); return { success: true };
  }
  @Patch('rundowns/:id/live')
  async live(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: LiveActivityDto) {
    const activity = dbResult<Activity>(await request.db.from('rundowns').select('*').eq('id', id).single());
    await requireEvent(request.db, activity.event_id, 'write');
    const now = new Date().toISOString();
    if (body.status === 'completed' && !activity.actual_start) throw new BadRequestException('Mulai kegiatan sebelum menyelesaikannya.');
    return dbResult(await request.db.from('rundowns').update({ status: body.status,
      ...(body.status === 'ongoing' ? { actual_start: activity.actual_start ?? now, actual_end: null } : {}),
      ...(body.status === 'completed' ? { actual_end: now } : {}),
      ...(body.status === 'pending' ? { actual_start: null, actual_end: null } : {}),
    }).eq('id', id).select('*').single());
  }
  @Post('events/:id/schedule/generate')
  async generate(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: GenerateDto) {
    await requireEvent(request.db, id, 'write');
    const event = dbResult<EventRecord>(await request.db.from('events').select('*').eq('id', id).single());
    const activities = dbResult<Activity[]>(await request.db.from('rundowns').select('*').eq('event_id', id).order('sort_order').limit(501));
    if (activities.length > 500) throw new BadRequestException('Maksimum 500 kegiatan per penyusunan jadwal.');
    if (body.availability?.some((window) => Date.parse(window.ends_at) <= Date.parse(window.starts_at))) throw new BadRequestException('Rentang ketersediaan tidak valid.');
    const result = generateSchedule({ ...event, activities, availability: body.availability });
    return dbResult(await request.db.from('schedule_generations').insert({ event_id: id, event_revision: event.revision, result, configuration: body }).select('*').single());
  }
  @Get('events/:id/schedule/generations')
  async generations(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    await requireEvent(request.db, id);
    return dbResult(await request.db.from('schedule_generations').select('*').eq('event_id', id).order('created_at', { ascending: false }).range(...pageRange(query)));
  }
  @Post('schedule/generations/:id/apply')
  async apply(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    const generation = dbResult<ScheduleGeneration>(await request.db.from('schedule_generations').select('*').eq('id', id).single());
    await requireEvent(request.db, generation.event_id, 'manage');
    if (!generation.result.valid) throw new BadRequestException('Selesaikan konflik sebelum menerapkan jadwal.');
    dbResult(await request.db.rpc('apply_schedule', { generation_id: id })); return { success: true };
  }
  @Post('events/:id/schedule/validate')
  async validate(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    await requireEvent(request.db, id);
    const event = dbResult<EventRecord>(await request.db.from('events').select('*').eq('id', id).single());
    const activities = dbResult<Activity[]>(await request.db.from('rundowns').select('*').eq('event_id', id).limit(501));
    if (activities.length > 500) throw new BadRequestException('Maksimum 500 kegiatan per validasi.');
    const conflicts = validateSchedule({ ...event, activities }, activities.filter((activity) => activity.starts_at && activity.ends_at).map((activity) => ({ activity_id: activity.id, starts_at: activity.starts_at!, ends_at: activity.ends_at! })));
    return { valid: conflicts.length === 0, conflicts };
  }
}
