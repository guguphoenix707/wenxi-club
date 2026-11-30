import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import type { CreateCardInput } from '../contracts/create-card.ts';
import type { CardRecord, CardRepository } from '../repository/cards.ts';
import {
  CARD_TEXT_LIMIT,
  cardTextLength,
  normalizeWhitespace,
  titleHash,
  uniqueTrimmed,
} from './card-text.ts';

export function createCardService(repository: CardRepository) {
  return {
    async create(userId: string, input: CreateCardInput): Promise<CardRecord> {
      const body = normalizeWhitespace(input.body);
      if (!body) throw new AppError(422, API_CODE.BUSINESS_RULE, '请填写题目');
      const referenceAnswer = normalizeWhitespace(input.referenceAnswer, { literalNewlines: true });
      if (cardTextLength(body, body, referenceAnswer) > CARD_TEXT_LIMIT) {
        throw new AppError(
          422,
          API_CODE.BUSINESS_RULE,
          `题目和参考答案合计不能超过 ${CARD_TEXT_LIMIT} 字`,
        );
      }
      const result = await repository.create({
        userId,
        title: body,
        body,
        referenceAnswer,
        category: normalizeWhitespace(input.category) || null,
        tags: uniqueTrimmed(input.tags),
        titleHash: titleHash(body),
      });
      if (result.ok) return result.card;
      if (result.reason === 'duplicate') {
        throw new AppError(422, API_CODE.BUSINESS_RULE, '这道题已经在题库里了');
      }
      if (result.reason === 'inactive') throw new AppError(401, API_CODE.NOT_OPEN, '账号已停用');
      throw new AppError(401, API_CODE.NOT_OPEN, '请先登录');
    },
  };
}

export type CardService = ReturnType<typeof createCardService>;
