import { BadRequestException, Injectable } from '@nestjs/common';
import type { AuthRequest } from '../auth/auth.guard';
import { dbResult, requireEvent } from '../common/database';
import { PaginationDto, escapeSearch, pageRange } from '../common/pagination.dto';

export type Resource = 'tasks' | 'task_checklists' | 'budgets' | 'expenses' | 'vendors' | 'guests' | 'event_sessions' | 'activity_logs';
const permission = (table: Resource) => ['budgets','expenses'].includes(table) ? 'finance' as const : ['vendors','guests'].includes(table) ? 'contacts' as const : table === 'activity_logs' ? 'manage' as const : 'read' as const;
const searchable: Partial<Record<Resource, string>> = { tasks:'title', expenses:'title', vendors:'name', guests:'name', budgets:'category', event_sessions:'name' };

@Injectable()
export class OperationsService {
  async list(request: AuthRequest, eventId: string, table: Resource, query: PaginationDto) {
    await requireEvent(request.db, eventId, permission(table));
    let builder = request.db.from(table).select('*', { count: 'exact' }).eq('event_id', eventId).order('id', { ascending: query.direction === 'asc' });
    if (query.search && searchable[table]) builder = builder.ilike(searchable[table]!, `%${escapeSearch(query.search)}%`);
    if (query.status && table === 'tasks') builder = builder.eq('status', query.status);
    const result = await builder.range(...pageRange(query));
    return { items: dbResult(result), total: result.count ?? 0, page: query.page, limit: query.limit };
  }
  async create(request: AuthRequest, eventId: string, table: Resource, body: object) {
    if (table === 'activity_logs') throw new BadRequestException();
    await requireEvent(request.db, eventId, permission(table) === 'read' ? 'write' : permission(table));
    if (table === 'expenses' && 'idempotency_key' in body) {
      const existing = dbResult<Record<string, unknown> | null>(await request.db.from(table).select('*').eq('event_id', eventId).eq('idempotency_key', body.idempotency_key).maybeSingle());
      if (existing) return existing;
    }
    return dbResult(await request.db.from(table).insert({ ...body, event_id: eventId }).select('*').single());
  }
  async update(request: AuthRequest, id: string, table: Resource, body: object) {
    const row = dbResult<{ event_id: string; assignee_id?: string }>(await request.db.from(table).select('*').eq('id', id).single());
    if (table === 'tasks' && row.assignee_id === request.user.id && Object.keys(body).every((field) => field === 'status')) {
      await requireEvent(request.db, row.event_id);
    } else await requireEvent(request.db, row.event_id, permission(table) === 'read' ? 'write' : permission(table));
    return dbResult(await request.db.from(table).update(body).eq('id', id).select('*').single());
  }
  async remove(request: AuthRequest, id: string, table: Resource) {
    const row = dbResult<{ event_id: string }>(await request.db.from(table).select('event_id').eq('id', id).single());
    await requireEvent(request.db, row.event_id, permission(table) === 'read' ? 'write' : permission(table));
    dbResult(await request.db.from(table).delete().eq('id', id)); return { success: true };
  }
}
