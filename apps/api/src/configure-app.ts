import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { Request, Response, NextFunction } from 'express';
import { ENVIRONMENT, type Environment } from './config/environment';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { TimeoutInterceptor } from './common/timeout.interceptor';

export function configureApp(app: INestApplication): void {
  const config = app.get<Environment>(ENVIRONMENT);
  app.use(helmet());
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.locals.requestId = randomUUID();
    response.setHeader('X-Request-Id', response.locals.requestId as string);
    next();
  });
  app.enableCors({ origin: config.webOrigin, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TimeoutInterceptor());
  if (config.nodeEnv !== 'production') {
    const document = SwaggerModule.createDocument(app,
      new DocumentBuilder().setTitle('Wedding Planner API').setVersion('1').addBearerAuth().build());
    SwaggerModule.setup('api/v1/docs', app, document);
  }
  app.enableShutdownHooks();
}
