import { BadRequestException, ConflictException, ForbiddenException, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { DatabaseSchemaNotReadyException } from './database-schema.exception';

const logger = new Logger('Database');

export function dbResult<T>(result: { data: unknown; error: PostgrestError | null }): T {
  if (result.error) {
    const code = result.error.code ?? '';
    if (['PGRST202','PGRST204','PGRST205','42703','42P01','42883'].includes(code)) {
      logger.error({ code, category:'schema_not_ready' });
      throw new DatabaseSchemaNotReadyException();
    }
    if (code === '42501') {
      logger.warn({ code, message: result.error.message, details: result.error.details, hint: result.error.hint });
      throw new ForbiddenException('Anda tidak memiliki izin untuk tindakan ini.');
    }
    if (code === '23505' || code === '40001') throw new ConflictException('Data telah berubah atau sudah tersedia. Muat ulang dan coba lagi.');
    if (code === 'PGRST116' || code === 'P0002') throw new NotFoundException('Data tidak ditemukan.');
    if (code.startsWith('22') || code.startsWith('23') || code === 'P0001') throw new BadRequestException('Data tidak sesuai aturan. Periksa waktu, relasi, dan nilai yang dimasukkan.');
    logger.error({ code, message: result.error.message, details: result.error.details, hint: result.error.hint });
    throw new ServiceUnavailableException('Database belum dapat digunakan.');
  }
  return result.data as T;
}

export async function requireEvent(db: SupabaseClient, eventId: string, permission: 'read' | 'write' | 'manage' | 'finance' | 'contacts' = 'read'): Promise<void> {
  const permissions = dbResult<Record<string, boolean>>(await db.rpc('event_permissions', { eid: eventId }));
  if (!permissions?.read) throw new NotFoundException('Acara tidak ditemukan.');
  if (!permissions[permission]) throw new ForbiddenException('Anda tidak memiliki izin untuk tindakan ini.');
}
