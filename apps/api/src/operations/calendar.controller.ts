import { BadRequestException, Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { dbResult } from '../common/database';
import { CalendarQueryDto } from './operations.dto';

@ApiTags('Calendar') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller('calendar')
export class CalendarController {
  @Get()
  async list(@Req() request: AuthRequest, @Query() query: CalendarQueryDto) {
    const from = Date.parse(query.from), to = Date.parse(query.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 400 * 86_400_000) {
      throw new BadRequestException('Rentang kalender tidak valid.');
    }
    
    const fromIso = new Date(from).toISOString(), toIso = new Date(to).toISOString();
    const [events, tasks, expenses] = await Promise.all([
      request.db.from('events').select('id,name,starts_at,ends_at,status,venue').neq('status', 'archived')
        .lte('starts_at', toIso).gte('ends_at', fromIso).order('starts_at'),
      request.db.from('tasks').select('id,event_id,title,due_at,status,priority')
        .not('due_at', 'is', null).gte('due_at', fromIso).lte('due_at', toIso).order('due_at'),
      request.db.from('expenses').select('id,event_id,title,due_at,amount')
        .not('due_at', 'is', null).gte('due_at', fromIso).lte('due_at', toIso).order('due_at'),
    ]);
    return { events: dbResult(events), tasks: dbResult(tasks), expenses: dbResult(expenses) };
  }
}