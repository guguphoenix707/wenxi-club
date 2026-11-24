import { APIError } from 'better-auth/api';
import { API_CODE, RATE_LIMIT_MESSAGE } from '../api/error-messages.ts';
import { PASSWORD_MIN_LENGTH } from './email.ts';

type AuthStatus = 'BAD_REQUEST' | 'FORBIDDEN' | 'UNAUTHORIZED' | 'UNPROCESSABLE_ENTITY' | 'INTERNAL_SERVER_ERROR' | 'TOO_MANY_REQUESTS';

const passwordTooShort = `密码至少 ${PASSWORD_MIN_LENGTH} 位`;

const LIBRARY_AUTH_ERRORS: Record<string, { status: AuthStatus; code: number; message: string }> = {
  VALIDATION_ERROR: { status: 'BAD_REQUEST', code: API_CODE.BAD_REQUEST, message: '请求参数不正确' },
  INVALID_EMAIL_OR_PASSWORD: {
    status: 'UNAUTHORIZED',
    code: API_CODE.BUSINESS_RULE,
    message: '邮箱或密码不正确，请重试；新用户请先注册。',
  },
  EMAIL_NOT_VERIFIED: { status: 'FORBIDDEN', code: API_CODE.BUSINESS_RULE, message: '请先完成邮箱验证后再登录。' },
  PASSWORD_TOO_SHORT: { status: 'BAD_REQUEST', code: API_CODE.BUSINESS_RULE, message: passwordTooShort },
  PASSWORD_TOO_LONG: { status: 'BAD_REQUEST', code: API_CODE.BUSINESS_RULE, message: '密码过长' },
  INVALID_PASSWORD: { status: 'BAD_REQUEST', code: API_CODE.BUSINESS_RULE, message: passwordTooShort },
  USER_ALREADY_EXISTS: { status: 'UNPROCESSABLE_ENTITY', code: API_CODE.BUSINESS_RULE, message: '该邮箱已注册，请切换到密码登录。' },
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: {
    status: 'UNPROCESSABLE_ENTITY',
    code: API_CODE.BUSINESS_RULE,
    message: '该邮箱已注册，请切换到密码登录。',
  },
};

export function authApiError(status: AuthStatus, code: number, message: string) {
  // 库把 code 标成 string。这里不转成字符串，响应里仍是数字。
  return APIError.from(status, { code: Number(code) as unknown as string, message });
}

export function replaceLibraryAuthError(error: APIError) {
  if (error.status === 'TOO_MANY_REQUESTS' || error.statusCode === 429) {
    return authApiError('TOO_MANY_REQUESTS', API_CODE.RATE_LIMIT, RATE_LIMIT_MESSAGE);
  }
  const raw = error.body?.code;
  const code = Number(raw);
  if (typeof code === 'number' && !Number.isNaN(code)) return error;
  const defined = typeof raw === 'string' ? LIBRARY_AUTH_ERRORS[raw] : undefined;
  if (!defined) return error;
  return authApiError(defined.status, defined.code, defined.message);
}
