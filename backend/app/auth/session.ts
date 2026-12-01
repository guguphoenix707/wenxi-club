import type { IncomingHttpHeaders } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import { isAPIError } from 'better-auth/api';
import { Inject, Injectable } from '@nestjs/common';
import { AUTH_RUNTIME, type InjectedAuthRuntime } from './tokens.ts';
import type { AuthenticatedUser } from './current-user.ts';
import { allowSessionForStatus } from './session-policy.ts';
import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';

export function loginRequired(): never {
  throw new AppError(401, API_CODE.NOT_OPEN, '请先登录');
}

@Injectable()
export class SessionService {
  constructor(@Inject(AUTH_RUNTIME) private readonly runtime: InjectedAuthRuntime) {}

  async getCurrentUser(
    headers: IncomingHttpHeaders,
    setCookies?: (cookies: string[]) => void,
  ): Promise<AuthenticatedUser | null> {
    if (!this.runtime) return null;
    const { auth } = this.runtime;
    try {
      // Cookie 随请求头交给 Better Auth 校验，不接受客户端指定的用户 ID。
      const { response: session, headers: responseHeaders } = await auth.api.getSession({
        headers: fromNodeHeaders(headers),
        returnHeaders: true,
      });
      const cookies = responseHeaders.getSetCookie();
      if (cookies.length) setCookies?.(cookies);
      const id = session?.user.id;
      if (typeof id !== 'string' || !id) return null;
      // Better Auth already loads the user with the session. Do not query it again.
      return allowSessionForStatus(session.user.status) ? { id } : null;
    } catch (error) {
      if (isAPIError(error) && (error.statusCode === 401 || error.statusCode === 403)) return null;
      throw error;
    }
  }
}
