import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { READ_USER_ID, type ReadUserId } from '../http/tokens.ts';
import { IS_PUBLIC_KEY } from './is-public.ts';
import { loginRequired } from './session.ts';
import type { AuthenticatedUser } from './current-user.ts';

type RequestWithUser = FastifyRequest & {
  user?: AuthenticatedUser;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    //FIXME 看不懂， 如Reflector
    @Inject(Reflector) private readonly reflector: Reflector,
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
    const userId = await this.readUserId(request.headers);
    if (!userId) loginRequired();
    request.user = { id: userId };
    return true;
  }
}
