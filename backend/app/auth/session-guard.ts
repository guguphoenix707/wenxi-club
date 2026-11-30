import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import type { AuthConfig } from '../config.ts';
import { AUTH_CONFIG, READ_USER_ID, type ReadUserId } from '../http/tokens.ts';
import { IS_PUBLIC_KEY } from './is-public.ts';
import type { AuthenticatedUser } from './current-user.ts';

type RequestWithUser = FastifyRequest & {
  user?: AuthenticatedUser;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    //FIXME 看不懂， 如Reflector
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AUTH_CONFIG) private readonly authConfig: AuthConfig | null,
    @Inject(READ_USER_ID) private readonly readUserId: ReadUserId,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const path = request.url?.split('?')[0] ?? '';
    if (isPublic || path === '/api/health' || path === '/api/auth' || path.startsWith('/api/auth/')) return true;
    if (!this.authConfig) throw new AppError(503, API_CODE.NOT_OPEN, '登录服务未配置');
    const userId = await this.readUserId(request.headers);
    if (!userId) throw new AppError(401, API_CODE.NOT_OPEN, '请先登录');
    request.user = { id: userId };
    return true;
  }
}
