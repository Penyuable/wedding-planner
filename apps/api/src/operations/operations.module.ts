import { Module } from '@nestjs/common';
import { OperationsService } from './operations.service';
import { TasksController } from './tasks.controller';
import { BudgetsController } from './budgets.controller';
import { ExpensesController } from './expenses.controller';
import { VendorsController } from './vendors.controller';
import { GuestsController } from './guests.controller';
import { SessionsController } from './sessions.controller';
import { ChecklistsController } from './checklists.controller';
import { OverviewController } from './overview.controller';
import { CalendarController } from './calendar.controller';
@Module({providers:[OperationsService],controllers:[TasksController,BudgetsController,ExpensesController,VendorsController,GuestsController,SessionsController,ChecklistsController,OverviewController,CalendarController]})
export class OperationsModule {}
