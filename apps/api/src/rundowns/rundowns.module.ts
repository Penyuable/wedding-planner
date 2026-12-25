import { Module } from '@nestjs/common';
import { RundownsController } from './rundowns.controller';
@Module({controllers:[RundownsController]}) export class RundownsModule {}
