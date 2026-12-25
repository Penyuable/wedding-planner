import { Controller, Get, Param, ParseUUIDPipe, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { dbResult, requireEvent } from '../common/database';
import { PaginationDto, pageRange } from '../common/pagination.dto';
import { OperationsService } from './operations.service';

@ApiTags('Overview') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class OverviewController {
  constructor(private readonly operations: OperationsService) {}
  @Get('dashboard/overview')
  async overview(@Req() request: AuthRequest) {
    const now = new Date().toISOString();
    const results = await Promise.all([
      request.db.from('events').select('id', { count: 'exact', head: true }).neq('status','archived'),
      request.db.from('events').select('id', { count: 'exact', head: true }).gt('starts_at',now).not('status','in','(archived,cancelled)'),
      request.db.from('events').select('id', { count: 'exact', head: true }).eq('status','ongoing'),
      request.db.from('tasks').select('id', { count: 'exact', head: true }).in('status',['todo','ongoing','review']),
      request.db.from('tasks').select('id', { count: 'exact', head: true }).in('status',['todo','ongoing','review']).lt('due_at',now),
    ]);
    results.forEach(dbResult);
    return { total_events: results[0].count ?? 0, upcoming_events: results[1].count ?? 0, active_events: results[2].count ?? 0, pending_tasks: results[3].count ?? 0, overdue_tasks: results[4].count ?? 0 };
  }
  @Get('events/:id/budget-summary')
  async summary(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    await requireEvent(request.db,id,'finance');
    return dbResult(await request.db.rpc('budget_summary',{ eid:id }));
  }
  @Get('events/:id/activity-logs')
  logs(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'activity_logs',query);
  }
  @Get('notifications')
  async notifications(@Req() request: AuthRequest, @Query() query: PaginationDto) {
    return dbResult(await request.db.from('notifications').select('*').order('created_at',{ascending:false}).range(...pageRange(query)));
  }
  @Patch('notifications/:id/read')
  async read(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return dbResult(await request.db.from('notifications').update({read_at:new Date().toISOString()}).eq('id',id).eq('user_id',request.user.id).select('*').single());
  }
}
