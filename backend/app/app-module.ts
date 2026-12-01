import { DatabaseModule } from './database/database-module.ts';
import { readAuthConfig } from './config.ts';
import { Module, type DynamicModule } from '@nestjs/common';
import { AuthModule } from './auth/auth-module.ts';
import { CardsModule } from './cards/cards-module.ts';
import { CommonModule } from './common/common-module.ts';
import type { ApplicationDependencies } from './http/tokens.ts';

@Module({})
export class AppModule {
  static register(env: NodeJS.ProcessEnv = process.env, dependencies: ApplicationDependencies = {}): DynamicModule {
    const authConfig = readAuthConfig(env);
    const databaseModule = DatabaseModule.register(authConfig?.databaseUrl);
    const authModule = AuthModule.register(env, dependencies.readUserId, databaseModule, authConfig);
    return {
      module: AppModule,
      imports: [CommonModule, databaseModule, authModule, CardsModule.register(databaseModule, dependencies.cards)],
    };
  }
}
