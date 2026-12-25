import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { GuestDto, UpdateGuestDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Guests') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class GuestsController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/guests')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'guests',query);
  }
  @Post('events/:id/guests')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: GuestDto) {
    return this.operations.create(request,id,'guests',body);
  }
  @Patch('guests/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateGuestDto) {
    return this.operations.update(request,id,'guests',body);
  }
  @Delete('guests/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'guests');
  }
}

