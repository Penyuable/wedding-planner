import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { ExpenseDto, UpdateExpenseDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Expenses') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class ExpensesController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/expenses')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'expenses',query);
  }
  @Post('events/:id/expenses')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ExpenseDto) {
    return this.operations.create(request,id,'expenses',body);
  }
  @Patch('expenses/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateExpenseDto) {
    return this.operations.update(request,id,'expenses',body);
  }
  @Delete('expenses/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'expenses');
  }
}

