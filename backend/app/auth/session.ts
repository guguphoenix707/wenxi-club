import type { IncomingHttpHeaders } from 'node:http';
import { fromNodeHeaders } from 'better-auth/node';
import { isAPIError } from 'better-auth/api';
import type { Pool } from 'pg';
import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import type { createAuthRuntime } from './create-auth.ts';

type AuthRuntime = ReturnType<typeof createAuthRuntime>;

export function loginRequired(): never {
  throw new AppError(401, API_CODE.NOT_OPEN, '请先登录');
}

export async function readSessionUserId(auth: AuthRuntime['auth'], pool: Pool, headers: IncomingHttpHeaders) {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(headers),
      query: { disableCookieCache: true, disableRefresh: true },
    });
    const id = session?.user.id;
    if (typeof id !== 'string' || !id) return null;
    const existing = await pool.query('SELECT id FROM users WHERE id = $1', [id]);
    return existing.rows[0] ? id : null;
  } catch (error) {
    if (isAPIError(error)) return null;
    throw error;
  }
}
