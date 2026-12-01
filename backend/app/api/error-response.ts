import { API_CODE, RATE_LIMIT_MESSAGE, SERVER_UNAVAILABLE_MESSAGE, type ApiData, type ApiEnvelope } from './error-messages.ts';

function asRecord(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isBusinessEnvelope(value: unknown) {
  const record = asRecord(value);
  if (!record || typeof record.code !== 'number' || !('data' in record)) return false;
  const err = asRecord(record.err);
  return record.code === API_CODE.OK && record.err === undefined
    || Boolean(err && typeof err.message === 'string');
}

function asApiData(value: unknown): ApiData {
  const record = asRecord(value);
  if (record) return record;
  if (Array.isArray(value)) return value.map((item) => asApiData(item));
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  return null;
}

function failureBody(value: unknown, status: number): ApiEnvelope | null {
  const record = asRecord(value);
  const nested = record ? asRecord(record.error) : null;
  const source = nested ?? record;
  const message = source && typeof source.message === 'string' ? source.message.trim() : '';
  const code = Number(source?.code);
  if (typeof code === 'number' && !Number.isNaN(code) && message) return { code, data: null, err: { message } };
  if (status === 429) return { code: API_CODE.RATE_LIMIT, data: null, err: { message: RATE_LIMIT_MESSAGE } };
  if (!source) return null;
  return { code: API_CODE.SERVER, data: null, err: { message: SERVER_UNAVAILABLE_MESSAGE } };
}

export function normalizeApiJson(status: number, raw: string) {
  if (status >= 300 && status < 400) return null;
  if (!raw.trim()) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (isBusinessEnvelope(parsed)) return null;
  const next: ApiEnvelope | null = status >= 400
    ? failureBody(parsed, status)
    : { code: API_CODE.OK, data: asApiData(parsed) };
  if (!next) return null;
  const encoded = JSON.stringify(next);
  return encoded === raw ? null : encoded;
}
