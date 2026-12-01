import { failToast } from '@/components/common/toast/util';
import { FALLBACK_MESSAGE, NETWORK_MESSAGE, TIMEOUT_MESSAGE } from '@/constants/error-messages';
import { isEmpty } from 'lodash-es';

export class ApiError extends Error {
  readonly code: unknown;

  constructor(message: string, code: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export class TimeoutError extends Error {
  constructor(message = TIMEOUT_MESSAGE) {
    super(message);
    this.name = 'TimeoutError';
  }
}

export class NetworkError extends Error {
  constructor(message = NETWORK_MESSAGE) {
    super(message);
    this.name = 'NetworkError';
  }
}

const REQUEST_TIMEOUT_MS = 20_000;

type JsonRequestInit = {
  method?: RequestInit['method'];
  body?: object | null;
  signal?: AbortSignal;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readMessage(value: unknown) {
  if (!isRecord(value) || !isRecord(value.err) || typeof value.err.message !== 'string') {
    return FALLBACK_MESSAGE;
  }
  const message = value.err.message.trim();
  return message || FALLBACK_MESSAGE;
}

async function readBody(response: Response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function isTimeout(error: unknown) {
  return error instanceof Error && error.name === 'TimeoutError';
}

function isAbort(error: unknown) {
  return error instanceof Error && error.name === 'AbortError';
}

export async function requestJson<T>(input: RequestInfo | URL, init?: JsonRequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...(init || {}),
      body: isEmpty(init?.body) ? undefined : JSON.stringify(init?.body),
    });
  } catch (error) {
    if (isAbort(error)) throw new NetworkError();
    const failure = isTimeout(error) ? new TimeoutError() : new NetworkError();
    failToast(failure.message);
    throw failure;
  }

  const body = await readBody(response);
  const code = isRecord(body) && 'code' in body ? body.code : null;
  if (code === 0) return (isRecord(body) ? body.data : null) as T;
  const failure = new ApiError(readMessage(body), code);
  failToast(failure.message);
  throw failure;
}
