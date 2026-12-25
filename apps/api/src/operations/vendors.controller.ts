import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { VendorDto, UpdateVendorDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Vendors') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class VendorsController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/vendors')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'vendors',query);
  }
  @Post('events/:id/vendors')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: VendorDto) {
    return this.operations.create(request,id,'vendors',body);
  }
  @Patch('vendors/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateVendorDto) {
    return this.operations.update(request,id,'vendors',body);
  }
  @Delete('vendors/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'vendors');
  }
}

