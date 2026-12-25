import { Body, Controller, Get, Inject, Patch, Post, Req, UnauthorizedException, UseGuards, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseService } from '../supabase/supabase.service';
import { ENVIRONMENT, type Environment } from '../config/environment';
import { AuthGuard, type AuthRequest } from './auth.guard';
import { EmailDto, LoginDto, PasswordDto, ProfileDto, RegisterDto } from './auth.dto';
import { dbResult } from '../common/database';

@ApiTags('Authentication')
@Throttle({ default: { limit: 10, ttl: 60_000 } })
@Controller('auth')
export class AuthController {
  constructor(private readonly supabase: SupabaseService, @Inject(ENVIRONMENT) private readonly config: Environment) {}

  @Post('register')
  async register(@Body() body: RegisterDto) {
    const { data, error } = await this.supabase.anonymous().auth.signUp({ email: body.email, password: body.password,
      options: { data: { display_name: body.display_name }, emailRedirectTo: `${this.config.webOrigin}/auth/callback` } });
    if (error) throw new BadRequestException('Pendaftaran belum berhasil. Periksa email dan kekuatan kata sandi, lalu coba lagi.');
    return { session: data.session, message: 'Periksa email Anda untuk memverifikasi akun.' };
  }
  @Post('login')
  async login(@Body() body: LoginDto) {
    const { data, error } = await this.supabase.anonymous().auth.signInWithPassword(body);
    if (error) throw new UnauthorizedException('Email atau kata sandi tidak sesuai, atau email belum diverifikasi.');
    return { session: data.session };
  }
  @Post('recovery')
  async recovery(@Body() body: EmailDto) {
    const { error } = await this.supabase.anonymous().auth.resetPasswordForEmail(body.email, { redirectTo: `${this.config.webOrigin}/auth/password` });
    if (error) throw new BadRequestException('Permintaan belum dapat diproses. Silakan coba lagi.');
    return { message: 'Jika email terdaftar, tautan pemulihan akan dikirim.' };
  }
  @Post('logout') @ApiBearerAuth() @UseGuards(AuthGuard)
  async logout(@Req() request: AuthRequest) {
    await this.supabase.logout(request.token);
    return { message: 'Sesi lokal berakhir.' };
  }
  @Get('me') @ApiBearerAuth() @UseGuards(AuthGuard)
  async me(@Req() request: AuthRequest) {
    return { id: request.user.id, email: request.user.email,
      profile: dbResult(await request.db.from('profiles').select('id,display_name').eq('id', request.user.id).single()) };
  }
  @Patch('profile') @ApiBearerAuth() @UseGuards(AuthGuard)
  async profile(@Req() request: AuthRequest, @Body() body: ProfileDto) {
    return dbResult(await request.db.from('profiles').update(body).eq('id', request.user.id).select('id,display_name').single());
  }
  @Patch('password') @ApiBearerAuth() @UseGuards(AuthGuard)
  async password(@Req() request: AuthRequest, @Body() body: PasswordDto) {
    await this.supabase.updatePassword(request.token,body.password);
    return { message: 'Kata sandi berhasil diperbarui.' };
  }
}
