import { Inject, Injectable, Module, type DynamicModule, type OnModuleDestroy } from '@nestjs/common';
import { DATABASE, createDatabaseRuntime, type DatabaseRuntime } from './runtime.ts';

@Injectable()
class DatabaseShutdown implements OnModuleDestroy {
  constructor(@Inject(DATABASE) private readonly database: DatabaseRuntime | null) {}
  onModuleDestroy() { return this.database?.close(); }
}
@Module({})
export class DatabaseModule {
  static register(databaseUrl?: string): DynamicModule {
    return { module: DatabaseModule, providers: [
      { provide: DATABASE, useFactory: () => databaseUrl ? createDatabaseRuntime(databaseUrl) : null },
      DatabaseShutdown,
    ], exports: [DATABASE] };
  }
}
