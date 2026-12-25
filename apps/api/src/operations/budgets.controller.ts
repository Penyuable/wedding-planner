import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard, type AuthRequest } from '../auth/auth.guard';
import { PaginationDto } from '../common/pagination.dto';
import { BudgetDto, UpdateBudgetDto } from './operations.dto';
import { OperationsService } from './operations.service';

@ApiTags('Budgets') @ApiBearerAuth() @UseGuards(AuthGuard) @Controller()
export class BudgetsController {
  constructor(private readonly operations: OperationsService) {}
  @Get('events/:id/budgets')
  list(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Query() query: PaginationDto) {
    return this.operations.list(request,id,'budgets',query);
  }
  @Post('events/:id/budgets')
  create(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: BudgetDto) {
    return this.operations.create(request,id,'budgets',body);
  }
  @Patch('budgets/:id')
  update(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateBudgetDto) {
    return this.operations.update(request,id,'budgets',body);
  }
  @Delete('budgets/:id')
  remove(@Req() request: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.operations.remove(request,id,'budgets');
  }
}

