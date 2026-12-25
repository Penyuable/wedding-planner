import { BadRequestException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { ENVIRONMENT, type Environment } from '../config/environment';

@Injectable()
export class SupabaseService {
  constructor(@Inject(ENVIRONMENT) private readonly config: Environment) {}

  anonymous() {
    return createClient(this.config.supabaseUrl, this.config.supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(8_000) }) },
    });
  }

  async updatePassword(token: string, password: string): Promise<void> {
    const response = await fetch(`${this.config.supabaseUrl}/auth/v1/user`, {
      method:'PUT', headers:{apikey:this.config.supabasePublishableKey,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
      body:JSON.stringify({password}), signal:AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new BadRequestException('Kata sandi belum dapat diperbarui. Gunakan tautan pemulihan terbaru.');
  }

  async logout(token: string): Promise<void> {
    const response = await fetch(`${this.config.supabaseUrl}/auth/v1/logout?scope=local`, {
      method:'POST', headers:{apikey:this.config.supabasePublishableKey,Authorization:`Bearer ${token}`}, signal:AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new BadRequestException('Sesi server belum dapat diakhiri. Silakan coba lagi.');
  }

  // Create a separate client for every caller; never store a user's session globally.
  forAccessToken(accessToken: string) {
    return createClient(this.config.supabaseUrl, this.config.supabasePublishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` }, fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(8_000) }) },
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
