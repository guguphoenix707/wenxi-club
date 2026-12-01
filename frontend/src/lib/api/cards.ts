import { requestJson } from './client';

export type CreatedCard = {
  id: string;
  title: string;
  referenceAnswer: string;
  category: string | null;
  tags: string[];
  version: number;
};

export type CreateCardRequest = {
  title: string;
  referenceAnswer: string;
  category: string;
  tags: string[];
};

export function createCard(input: CreateCardRequest) {
  return requestJson<CreatedCard>('/api/cards', { body: input });
}

export type CardList = {
  items: {
    id: string;
    title: string;
    category: string | null;
    tags: string[];
    stage: 'new' | 'learning' | 'review' | 'relearning';
    nextReviewAt: string | null;
  }[];
  page: number;
  pageSize: number;
  total: number;
};

export function listCards(input: { page: number; pageSize: number; keyword?: string; category?: string }) {
  return requestJson<CardList>('/api/cards/list', { body: input });
}
