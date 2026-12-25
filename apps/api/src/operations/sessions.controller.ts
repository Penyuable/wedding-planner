import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { SessionDto, UpdateSessionDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Sessions') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class SessionsController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/sessions')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'event_sessions',query);
  }
  @Post('events/:id/sessions')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: SessionDto) {
    return this.operations.create(request,id,'event_sessions',body);
  }
  @Patch('sessions/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateSessionDto) {
    return this.operations.update(request,id,'event_sessions',body);
  }
  @Delete('sessions/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'event_sessions');
  }
}

