import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';

export type AuthenticatedUser = {
  id: string;
};

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
  const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
  if (!request.user) throw new AppError(401, API_CODE.NOT_OPEN, '请先登录');
  return request.user;
});
