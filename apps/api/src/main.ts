import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { configureApp } from './configure-app';
import { ENVIRONMENT, type Environment } from './config/environment';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const { port } = app.get<Environment>(ENVIRONMENT);
  await app.listen(port, '0.0.0.0');
}

void bootstrap().catch(() => {
  Logger.error('API gagal dimulai. Periksa konfigurasi environment dan log startup.', 'Bootstrap');
  process.exitCode = 1;
});
