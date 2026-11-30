import type { IncomingHttpHeaders } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import { isAPIError } from 'better-auth/api';
import type { createAuthRuntime } from './create-auth.ts';

type AuthRuntime = ReturnType<typeof createAuthRuntime>;

export async function readSessionUserId(auth: AuthRuntime['auth'], headers: IncomingHttpHeaders) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(headers),
      query: { disableCookieCache: true, disableRefresh: true },
    });
    const id = session?.user.id;
    return typeof id === 'string' && id ? id : null;
  } catch (error) {
    if (isAPIError(error)) return null;
    throw error;
  }
}
