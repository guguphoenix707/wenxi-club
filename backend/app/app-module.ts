import { Inject, Injectable, Module, type DynamicModule, type OnModuleDestroy } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuthHttp } from './auth/auth-http.ts';
import { LoginMethodsController } from './auth/login-methods-controller.ts';
import { createAuthRuntime } from './auth/create-auth.ts';
import { readSessionUserId } from './auth/session.ts';
import { SessionGuard } from './auth/session-guard.ts';
import { CardsModule } from './cards/cards-module.ts';
import { CommonModule } from './common/common-module.ts';
import { readAuthConfig, type AuthConfig } from './config.ts';
import { ApiExceptionFilter } from './http/api-exception-filter.ts';
import {
  AUTH_CONFIG,
  AUTH_RUNTIME,
  CARD_REPOSITORY,
  CARD_SERVICE,
  READ_USER_ID,
  type ApplicationDependencies,
  type AuthRuntime,
  type InjectedCardRepository,
  type ReadUserId,
} from './http/tokens.ts';
import { createCardRepository } from './repository/cards.ts';
import { createCardService } from './service/cards.ts';

const PROCESS_ENV = Symbol('PROCESS_ENV');

@Injectable()
class AuthShutdown implements OnModuleDestroy {
  constructor(@Inject(AUTH_RUNTIME) private readonly runtime: AuthRuntime | null) {}

  onModuleDestroy() {
    return this.runtime?.close() ?? Promise.resolve();
  }
}

@Module({})
export class AppModule {
  static register(env: NodeJS.ProcessEnv = process.env, dependencies: ApplicationDependencies = {}): DynamicModule {
    return {
      module: AppModule,
      global: true,
      imports: [CommonModule, CardsModule],
      controllers: [LoginMethodsController],
      providers: [
        { provide: PROCESS_ENV, useValue: env },
        {
          provide: AUTH_CONFIG,
          //FIXME 啥意思
          useFactory: (current: NodeJS.ProcessEnv) => readAuthConfig(current),
          inject: [PROCESS_ENV],
        },
        {
          provide: AUTH_RUNTIME,
          useFactory: (config: AuthConfig | null) => config ? createAuthRuntime(config) : null,
          inject: [AUTH_CONFIG],
        },
        {
          provide: CARD_REPOSITORY,
          useFactory: (runtime: AuthRuntime | null) => dependencies.cards ?? (runtime ? createCardRepository(runtime.pool) : null),
          inject: [AUTH_RUNTIME],
        },
        {
          provide: CARD_SERVICE,
          useFactory: (repository: InjectedCardRepository) => repository ? createCardService(repository) : null,
          inject: [CARD_REPOSITORY],
        },
        {
          provide: READ_USER_ID,
          useFactory: (runtime: AuthRuntime | null): ReadUserId => dependencies.readUserId
            ?? (runtime ? (headers) => readSessionUserId(runtime.auth, runtime.pool, headers) : async () => null),
          inject: [AUTH_RUNTIME],
        },
        AuthShutdown,
        AuthHttp,
        { provide: APP_GUARD, useClass: SessionGuard },
        { provide: APP_FILTER, useClass: ApiExceptionFilter },
      ],
      exports: [AUTH_CONFIG, AUTH_RUNTIME, CARD_REPOSITORY, CARD_SERVICE, READ_USER_ID],
    };
  }
}
