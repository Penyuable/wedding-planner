import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { dbResult, requireEvent } from '../common/database';
import { PaginationDto, pageRange } from '../common/pagination.dto';
import { InvitationDto, OrganizationDto } from './organizations.dto';

@ApiTags('Organizations') @ApiBearerAuth() @UseGuards(AuthGuard)
@Controller()
export class OrganizationsController {
  @Get('organizations')
  async list(@Req() request: AuthRequest, @Query() query: PaginationDto) {
    const result = await request.db.from('organizations').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(...pageRange(query));
    return { items: dbResult(result), total: result.count ?? 0, page: query.page, limit: query.limit };
  }
  @Post('organizations')
  async create(@Req() request: AuthRequest, @Body() body: OrganizationDto) {
    const id = dbResult<string>(await request.db.rpc('create_organization', { org_name: body.name }));
    return dbResult(await request.db.from('organizations').select('*').eq('id', id).single());
  }
  @Get('organizations/:id/members')
  async members(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return dbResult(await request.db.from('organization_members').select('user_id,role').eq('organization_id', id).range(...pageRange(query)));
  }
  @Post('organizations/:id/invitations')
  async invite(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: InvitationDto) {
    const owner = dbResult<{ role: string } | null>(await request.db.from('organization_members').select('role').eq('organization_id', id).eq('user_id', request.user.id).maybeSingle());
    if (owner?.role !== 'owner') {
      if (!body.event_id) throw new ForbiddenException('Hanya pemilik organisasi dapat mengundang anggota organisasi.');
      await requireEvent(request.db,body.event_id,'manage');
    }
    return dbResult(await request.db.from('invitations').insert({ ...body, email: body.email.toLowerCase(), organization_id: id }).select('*').single());
  }
  @Get('invitations')
  async invitations(@Req() request: AuthRequest, @Query() query: PaginationDto) {
    return dbResult(await request.db.from('invitations').select('*').is('accepted_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).range(...pageRange(query)));
  }
  @Post('invitations/:id/accept')
  async accept(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return { id: dbResult(await request.db.rpc('accept_invitation', { invitation_id: id })) };
  }
}
