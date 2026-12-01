import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import type { CreateCardInput } from '../contracts/create-card.ts';
import type { CardRecord, CardRepository } from '../repository/cards.ts';
import { BODY_LIMIT, TITLE_LIMIT, titleHash } from './card-text.ts';

export function createCardService(repository: CardRepository) {
  return {
    async create(userId: string, input: CreateCardInput): Promise<CardRecord> {
      if (input.title.length > TITLE_LIMIT) {
        throw new AppError(422, API_CODE.BUSINESS_RULE, `标题不能超过 ${TITLE_LIMIT} 字`);
      }
      if (input.body.length > BODY_LIMIT) {
        throw new AppError(422, API_CODE.BUSINESS_RULE, `正文不能超过 ${BODY_LIMIT} 字`);
      }
      const result = await repository.create({
        userId,
        title: input.title,
        body: input.body,
        referenceAnswer: input.referenceAnswer,
        category: input.category || null,
        tags: input.tags,
        titleHash: titleHash(input.title),
      });
      if (result.ok) return result.card;
      if (result.reason === 'duplicate') {
        throw new AppError(422, API_CODE.BUSINESS_RULE, '这道题已经在题库里了');
      }
      if (result.reason === 'inactive') throw new AppError(401, API_CODE.NOT_OPEN, '账号已停用');
      throw new Error('card user is missing');
    },
  };
}

export type CardService = ReturnType<typeof createCardService>;
