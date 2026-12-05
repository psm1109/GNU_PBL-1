import { Global, Module } from '@nestjs/common';
import { SupabaseRest } from './supabase-rest';

@Global()
@Module({ providers: [SupabaseRest], exports: [SupabaseRest] })
export class DatabaseModule {}
