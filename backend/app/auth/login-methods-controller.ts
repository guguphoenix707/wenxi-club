import { Controller, Get, Inject } from '@nestjs/common';
import { API_CODE, successEnvelope } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import { hasWeChatAuth, type AuthConfig } from '../config.ts';
import { AUTH_CONFIG } from '../http/tokens.ts';
import { Public } from './is-public.ts';

@Controller('auth')
@Public()
export class LoginMethodsController {
  constructor(@Inject(AUTH_CONFIG) private readonly authConfig: AuthConfig | null) {}

  @Get('login-methods')
  loginMethods() {
    if (!this.authConfig) throw new AppError(503, API_CODE.NOT_OPEN, '登录服务未配置');
    return successEnvelope({
      emailPassword: true,
      wechat: hasWeChatAuth(this.authConfig),
    });
  }
}
