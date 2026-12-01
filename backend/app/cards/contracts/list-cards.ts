import type { ListCardsDto } from './card-dtos.ts';
import { API_CODE } from '../../api/error-messages.ts';
import { AppError } from '../../app-error.ts';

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

export function normalizeListCards(input: ListCardsDto): ListCardsInput {
  const { page, pageSize, keyword, category } = input;
  if (!Number.isSafeInteger((page - 1) * pageSize)) {
    throw new AppError(400, API_CODE.BAD_REQUEST, '请求参数不正确');
  }
  return { page, pageSize, keyword: keyword.trim(), category: category.trim() };
}
