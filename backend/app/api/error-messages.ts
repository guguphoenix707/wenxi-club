export const API_CODE: Record<string, number> = {
  OK: 0,
  BAD_REQUEST: 40000,
  TOKEN_EXPIRED: 40001,
  RATE_LIMIT: 40009,
  NOT_OPEN: 40100,
  BUSINESS_RULE: 40200,
  SERVER: 50000,
};

export const RATE_LIMIT_MESSAGE = '请求过于频繁';
export const SERVER_UNAVAILABLE_MESSAGE = '登录服务暂时不可用';

export type ApiData =
  | Record<string, unknown>
  | string
  | number
  | boolean
  | null
  | ApiData[];

export type ApiEnvelope<T = ApiData> = {
  code: number;
  data: T;
  err: { msg: string };
};

export function successEnvelope<T extends ApiData>(data: T): ApiEnvelope<T> {
  return { code: API_CODE.OK, data, err: { msg: '' } };
}

export function errorEnvelope(code: number, message: string): ApiEnvelope<null> {
  return { code, data: null, err: { msg: message } };
}
