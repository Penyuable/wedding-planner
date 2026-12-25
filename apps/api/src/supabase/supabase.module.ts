import { Global, Module } from '@nestjs/common';
import { ENVIRONMENT, readEnvironment } from '../config/environment';
import { SupabaseService } from './supabase.service';
@Global() @Module({ providers: [{provide:ENVIRONMENT,useFactory:()=>readEnvironment(process.env)},SupabaseService], exports:[ENVIRONMENT,SupabaseService] })
export class SupabaseModule {}
