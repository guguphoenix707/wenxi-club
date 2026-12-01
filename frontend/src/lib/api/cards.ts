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
