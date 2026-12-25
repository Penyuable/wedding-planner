import { ServiceUnavailableException } from '@nestjs/common';

export class DatabaseSchemaNotReadyException extends ServiceUnavailableException {
  readonly code = 'DATABASE_SCHEMA_NOT_READY';
  constructor() {
    super('Fitur ini belum diaktifkan pada database. Hubungi administrator untuk memperbarui aplikasi.');
  }
}
