import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import { normalizeWhitespace, uniqueTrimmed } from '../service/card-text.ts';

export type CreateCardInput = {
  title: string;
  body: string;
  referenceAnswer: string;
  category: string;
  tags: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function parseCreateCard(value: unknown): CreateCardInput {
  if (!isRecord(value) || typeof value.title !== 'string') {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  if (value.body !== undefined && typeof value.body !== 'string') {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  if (value.referenceAnswer !== undefined && typeof value.referenceAnswer !== 'string') {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  if (value.category !== undefined && typeof value.category !== 'string') {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  if (value.tags !== undefined && !isStringArray(value.tags)) {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  const title = normalizeWhitespace(value.title);
  if (!title) throw new AppError(422, API_CODE.BUSINESS_RULE, '请填写题目');
  return {
    title,
    body: normalizeWhitespace(typeof value.body === 'string' ? value.body : ''),
    referenceAnswer: normalizeWhitespace(
      typeof value.referenceAnswer === 'string' ? value.referenceAnswer : '',
      { literalNewlines: true },
    ),
    category: normalizeWhitespace(typeof value.category === 'string' ? value.category : ''),
    tags: uniqueTrimmed(isStringArray(value.tags) ? value.tags : []),
  };
}
