import { createHash } from 'node:crypto';

export const TITLE_LIMIT = 200;
export const BODY_LIMIT = 1000;

export function normalizeWhitespace(value: string, options?: { literalNewlines?: boolean }) {
  const text = options?.literalNewlines ? value.replaceAll('\\n', '\n') : value;
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
}

export function titleHash(title: string) {
  return createHash('sha256').update(title).digest('hex');
}

export function uniqueTrimmed(values: string[]) {
  const cleaned = values.map((value) => normalizeWhitespace(value));
  return [...new Set(cleaned.filter(Boolean))];
}
