import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import type { HealthResponse, ReadinessResponse } from '@wedding/api-contracts';
import { SupabaseService } from '../supabase/supabase.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  @ApiOperation({ summary: 'Pemeriksaan proses API' })
  @ApiOkResponse({ schema: { example: { status: 'ok' } } })
  health(): HealthResponse { return { status: 'ok' }; }

  @Get('ready')
  @ApiOperation({ summary: 'Pemeriksaan koneksi Supabase Auth; bukan validasi schema database' })
  @ApiOkResponse({ schema: { example: { status: 'ok', services: { supabaseAuth: 'reachable' } } } })
  @ApiServiceUnavailableResponse({ description: 'Supabase tidak dapat dihubungi.' })
  async ready(): Promise<ReadinessResponse> {
    await this.supabase.checkConnection();
    return { status: 'ok', services: { supabaseAuth: 'reachable' } };
  }
}
