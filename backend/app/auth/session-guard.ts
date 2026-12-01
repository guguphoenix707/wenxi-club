import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { IS_PUBLIC_KEY } from './is-public.ts';
import { SessionService, loginRequired } from './session.ts';
import type { AuthenticatedUser } from './current-user.ts';

type RequestWithUser = FastifyRequest & {
  user?: AuthenticatedUser;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    //FIXME 看不懂， 如Reflector
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const path = request.url?.split('?')[0] ?? '';
    if (isPublic || path === '/api/health' || path === '/api/auth' || path.startsWith('/api/auth/'))
      return true;
    const reply = context.switchToHttp().getResponse<FastifyReply>();
    const user = await this.sessions.getCurrentUser(request.headers, (cookies) => {
      reply.header('set-cookie', cookies);
    });
    if (!user) loginRequired();
    request.user = user;
    return true;
  }
}
