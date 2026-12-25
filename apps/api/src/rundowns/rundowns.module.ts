import { Module } from '@nestjs/common';
import { RundownsController } from './rundowns.controller';
import { AutomationController } from '../scheduling/automation.controller';
@Module({controllers:[RundownsController,AutomationController]}) export class RundownsModule {}
