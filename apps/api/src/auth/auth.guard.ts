import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service';

export interface AuthRequest extends Request { user: User; db: SupabaseClient; token: string }

@Injectable() 
export class AuthGuard implements CanActivate {
  constructor(private readonly supabase: SupabaseService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const match = /^Bearer ([^\s]+)$/.exec(request.headers.authorization ?? '');
    if (!match) throw new UnauthorizedException('Silakan masuk terlebih dahulu.');
    const client = this.supabase.forAccessToken(match[1]);
    const { data, error } = await client.auth.getUser(match[1]);
    if (error || !data.user || data.user.is_anonymous) throw new UnauthorizedException('Sesi berakhir. Silakan masuk kembali.');
    request.user = data.user; request.db = client; request.token = match[1];
    return true;
  }
}
