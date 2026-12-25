import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { TaskDto, UpdateTaskDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Tasks') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class TasksController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/tasks')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'tasks',query);
  }
  @Post('events/:id/tasks')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: TaskDto) {
    return this.operations.create(request,id,'tasks',body);
  }
  @Patch('tasks/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateTaskDto) {
    return this.operations.update(request,id,'tasks',body);
  }
  @Delete('tasks/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'tasks');
  }
}

