import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { loginRequired } from './session.ts';

export type AuthenticatedUser = {
  id: string;
};

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
  const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
  if (!request.user) loginRequired();
  return request.user;
});
