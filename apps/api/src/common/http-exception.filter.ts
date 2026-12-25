import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { ApiErrorResponse } from '@wedding/api-contracts';
import { DatabaseSchemaNotReadyException } from './database-schema.exception';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const body = exception instanceof HttpException ? exception.getResponse() : undefined;
    let message: string | string[] = 'Terjadi kesalahan pada server.';
    if (status < 500) {
      message = typeof body === 'string' ? body :
        (body && typeof body === 'object' && 'message' in body ? body.message as string | string[] : 'Permintaan tidak dapat diproses.');
    } else if (exception instanceof DatabaseSchemaNotReadyException) {
      message = exception.message;
    } else if (status === 503) {
      message = 'Layanan sementara tidak tersedia. Silakan coba lagi.';
    }
    if (status === 403) {
      this.logger.warn({ requestId: response.locals.requestId, method: request.method, path: request.path, status, message });
    } else if (status >= 500) {
      this.logger.error({ requestId: response.locals.requestId, method: request.method, path: request.path, status });
    }
    const payload: ApiErrorResponse = {
      statusCode: status, code: exception instanceof DatabaseSchemaNotReadyException ? exception.code : `HTTP_${status}`, message,
      requestId: response.locals.requestId as string, timestamp: new Date().toISOString(),
    };
    response.status(status).json(payload);
  }
}
