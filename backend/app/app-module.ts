import { Module, type DynamicModule } from '@nestjs/common';
import { AuthModule } from './auth/auth-module.ts';
import { CardsModule } from './cards/cards-module.ts';
import { CommonModule } from './common/common-module.ts';
import type { ApplicationDependencies } from './http/tokens.ts';

@Module({})
export class AppModule {
  static register(env: NodeJS.ProcessEnv = process.env, dependencies: ApplicationDependencies = {}): DynamicModule {
    const authModule = AuthModule.register(env, dependencies.readUserId);
    return {
      module: AppModule,
      imports: [CommonModule, authModule, CardsModule.register(authModule, dependencies.cards)],
    };
  }
}
