import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { ChecklistDto, UpdateChecklistDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Checklists') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class ChecklistsController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/checklists')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'task_checklists',query);
  }
  @Post('events/:id/checklists')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ChecklistDto) {
    return this.operations.create(request,id,'task_checklists',body);
  }
  @Patch('checklists/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateChecklistDto) {
    return this.operations.update(request,id,'task_checklists',body);
  }
  @Delete('checklists/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'task_checklists');
  }
}

