import { Inject, Injectable } from '@nestjs/common';
import { CARD_REPOSITORY } from './tokens.ts';
import type { ListCardsInput } from './contracts/list-cards.ts';
import { API_CODE } from '../api/error-messages.ts';
import { AppError } from '../app-error.ts';
import type { CreateCardDto } from './contracts/card-dtos.ts';
import type { CardRecord, CardRepository } from './cards-repository.ts';
import { titleHash } from './card-text.ts';

@Injectable()
export class CardService {
  constructor(@Inject(CARD_REPOSITORY) private readonly cards: CardRepository | null) {}
  private get repository(): CardRepository {
    if (!this.cards) throw new AppError(503, API_CODE.NOT_OPEN, '登录服务未配置');
    return this.cards;
  }
  list(userId: string, input: ListCardsInput) {
    return this.repository.list(userId, input);
  }
  async create(userId: string, input: CreateCardDto): Promise<CardRecord> {
    const result = await this.repository.create({
      userId,
      title: input.title,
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
  }
}
