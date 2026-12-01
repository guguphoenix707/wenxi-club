import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';

export type ListCardsInput = {
  page: number;
  pageSize: number;
  keyword: string;
  category: string;
};

export type CardListItem = {
  id: string;
  title: string;
  category: string | null;
  tags: string[];
  stage: 'new' | 'learning' | 'review' | 'relearning';
  nextReviewAt: string | null;
};

export type CardList = {
  items: CardListItem[];
  page: number;
  pageSize: number;
  total: number;
};

export function parseListCards(value: unknown): ListCardsInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  const input = value as Record<string, unknown>;
  const page = input.page === undefined ? 1 : input.page;
  const pageSize = input.pageSize === undefined ? 20 : input.pageSize;
  const keyword = input.keyword === undefined ? '' : input.keyword;
  const category = input.category === undefined ? '' : input.category;
  if (typeof page !== 'number' || !Number.isSafeInteger(page) || page < 1
    || typeof pageSize !== 'number' || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100
    || !Number.isSafeInteger((page - 1) * pageSize)
    || typeof keyword !== 'string' || typeof category !== 'string') {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  return { page, pageSize, keyword: keyword.trim(), category: category.trim() };
}
