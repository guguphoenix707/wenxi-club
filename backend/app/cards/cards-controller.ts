import { parseListCards } from '../contracts/list-cards.ts';
import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { successEnvelope } from '../api/error-messages.ts';
import { CurrentUser, type AuthenticatedUser } from '../auth/current-user.ts';
import { parseCreateCard } from '../contracts/create-card.ts';
import { CARD_SERVICE } from '../http/tokens.ts';
import type { CardService } from '../service/cards.ts';

@Controller('cards')
export class CardsController {
  constructor(@Inject(CARD_SERVICE) private readonly cards: CardService) {}

  @Post('list')
  @HttpCode(200)
  async list(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return successEnvelope(await this.cards.list(user.id, parseListCards(body)));
  }

  @Post()
  @HttpCode(200)
  async create(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return successEnvelope(await this.cards.create(user.id, parseCreateCard(body)));
  }
}
