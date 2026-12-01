import { DATABASE, type DatabaseRuntime } from '../database/runtime.ts';
import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { createMailer } from '../mail/index.ts';
import type { AuthConfig } from '../config.ts';
import { AUTH_CONFIG, AUTH_RUNTIME, type ReadUserId } from './tokens.ts';
import { AuthHttp } from './auth-http.ts';
import { createAuthRuntime } from './create-auth.ts';
import { LoginMethodsController } from './login-methods-controller.ts';
import { SessionService } from './session.ts';
import { SessionGuard } from './session-guard.ts';

@Module({})
export class AuthModule {
  static register(
    env: NodeJS.ProcessEnv,
    readUserId: ReadUserId | undefined,
    databaseModule: DynamicModule,
    config: AuthConfig | null,
  ): DynamicModule {
    return {
      module: AuthModule,
      imports: [databaseModule],
      controllers: [LoginMethodsController],
      providers: [
        { provide: AUTH_CONFIG, useValue: config },
        {
          provide: AUTH_RUNTIME,
          useFactory: (database: DatabaseRuntime | null) =>
            config && database ? createAuthRuntime(config, { mailer: createMailer(env), database }) : null,
          inject: [DATABASE],
        },
        readUserId
          ? {
              provide: SessionService,
              useValue: {
                getCurrentUser: async (headers: Parameters<SessionService['getCurrentUser']>[0]) => {
                  const id = await readUserId(headers);
                  return id ? { id } : null;
                },
              } satisfies Pick<SessionService, 'getCurrentUser'>,
            }
          : SessionService,
        AuthHttp,
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
      exports: [AUTH_CONFIG, AUTH_RUNTIME],
    };
  }
}
