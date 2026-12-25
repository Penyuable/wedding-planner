import { randomUUID } from 'node:crypto';
import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { EventRecord } from '@wedding/api-contracts';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { dbResult, requireEvent } from '../common/database';
import { PaginationDto, escapeSearch, pageRange } from '../common/pagination.dto';
import { CreateEventDto, MemberDto, UpdateEventDto } from './events.dto';

@ApiTags('Events') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller('events')
export class EventsController {
  @Get()
  async list(@Req() request: AuthRequest, @Query() query: PaginationDto) {
    let builder = request.db.from('events').select('*', { count: 'exact' }).order('starts_at', { ascending: query.direction === 'asc' });
    if (query.search) builder = builder.ilike('name', `%${escapeSearch(query.search)}%`);
    if (query.status) builder = builder.eq('status', query.status);
    const result = await builder.range(...pageRange(query));
    return { items: dbResult(result), total: result.count ?? 0, page: query.page, limit: query.limit };
  }
  @Post()
  async create(@Req() request: AuthRequest, @Body() body: CreateEventDto) {
    this.validateTime(body.starts_at, body.ends_at);
    const owner = dbResult<{ role: string } | null>(await request.db.from('organization_members').select('role').eq('organization_id', body.organization_id).eq('user_id', request.user.id).maybeSingle());
    if (owner?.role !== 'owner') throw new ForbiddenException('Pembuatan acara memerlukan izin pemilik organisasi.');
    // INSERT ... RETURNING cannot evaluate events_read (which checks the new row's
    // existence through event_access) before the statement finishes, so insert then read.
    const id = randomUUID();
    dbResult(await request.db.from('events').insert({ ...body, id }));
    return dbResult(await request.db.from('events').select('*').eq('id', id).single());
  }
  @Get(':id')
  async detail(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    await requireEvent(request.db, id);
    return { event: dbResult(await request.db.from('events').select('*').eq('id', id).single()), permissions: dbResult(await request.db.rpc('event_permissions', { eid: id })) };
  }
  @Patch(':id')
  async update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateEventDto) {
    await requireEvent(request.db, id, 'manage');
    if (body.organization_id) throw new BadRequestException('Organisasi acara tidak dapat dipindahkan.');
    const event = dbResult<EventRecord>(await request.db.from('events').select('*').eq('id', id).single());
    this.validateTime(body.starts_at ?? event.starts_at, body.ends_at ?? event.ends_at);
    return dbResult(await request.db.from('events').update(body).eq('id', id).select('*').single());
  }
  @Post(':id/duplicate')
  async duplicate(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    const copyId = dbResult<string>(await request.db.rpc('duplicate_event', { source_id: id }));
    return dbResult(await request.db.from('events').select('*').eq('id', copyId).single());
  }
  @Delete(':id')
  async archive(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    await requireEvent(request.db, id, 'manage');
    return dbResult(await request.db.from('events').update({ status: 'archived' }).eq('id', id).select('*').single());
  }
  @Get(':id/members')
  async members(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    await requireEvent(request.db, id);
    return dbResult(await request.db.from('event_members').select('user_id,role').eq('event_id', id).range(...pageRange(query)));
  }
  @Patch(':id/members')
  async member(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: MemberDto) {
    await requireEvent(request.db, id, 'manage');
    // Membership changes use invitations, never arbitrary unconsented user IDs.
    return dbResult(await request.db.from('event_members').update({ role: body.role }).eq('event_id', id).eq('user_id', body.user_id).select('user_id,role').single());
  }
  private validateTime(start: string, end: string): void {
    if (Date.parse(end) <= Date.parse(start)) throw new BadRequestException('Waktu selesai harus setelah waktu mulai.');
  }
}
