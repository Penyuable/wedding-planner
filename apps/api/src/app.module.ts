import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ENVIRONMENT, readEnvironment } from './config/environment';
import { HealthController } from './health/health.controller';
import { SupabaseService } from './supabase/supabase.service';

@Module({
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
  controllers: [HealthController],
  providers: [
    { provide: ENVIRONMENT, useFactory: () => readEnvironment(process.env) },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    SupabaseService,
  ],
})
export class AppModule {}
