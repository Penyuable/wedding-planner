import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { ENVIRONMENT, type Environment } from '../config/environment';

@Injectable()
export class SupabaseService {
  constructor(@Inject(ENVIRONMENT) private readonly config: Environment) {}

  // Create a separate client for every caller; never store a user's session globally.
  forAccessToken(accessToken: string) {
    return createClient(this.config.supabaseUrl, this.config.supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
  }

  async checkConnection(): Promise<void> {
    try {
      const result = await fetch(`${this.config.supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: this.config.supabasePublishableKey },
        signal: AbortSignal.timeout(5_000),
      });
      if (!result.ok) throw new Error('Supabase unavailable');
      const body: unknown = await result.json();
      if (!body || typeof body !== 'object' || !('external' in body)) throw new Error('Unexpected response');
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
