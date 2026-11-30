import { Controller, Get, Inject } from '@nestjs/common';
import { successEnvelope } from '../api/error-messages.ts';
import { hasWeChatAuth, type AuthConfig } from '../config.ts';
import { AUTH_CONFIG } from '../http/tokens.ts';
import { Public } from './is-public.ts';

@Controller('auth')
@Public()
export class LoginMethodsController {
  constructor(@Inject(AUTH_CONFIG) private readonly authConfig: AuthConfig | null) {}

  @Get('login-methods')
  loginMethods() {
    const config = this.authConfig;
    return successEnvelope({
      emailPassword: true,
      wechat: config ? hasWeChatAuth(config) : false,
    });
  }
}
