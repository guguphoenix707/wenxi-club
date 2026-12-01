import { ApiErrorResponses } from '../api/response-docs.ts';
import { CardListResponseDto, CreatedCardResponseDto } from './contracts/card-response-dtos.ts';
import { ApiBody, ApiTags, ApiCookieAuth, ApiOkResponse } from '@nestjs/swagger';
import { CreateCardDto, ListCardsDto } from './contracts/card-dtos.ts';
import { ValidatedBody } from '../http/validation.ts';
import { normalizeListCards } from './contracts/list-cards.ts';
import { Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { successEnvelope } from '../api/error-messages.ts';
import { CurrentUser, type AuthenticatedUser } from '../auth/current-user.ts';
import { CardService } from './cards-service.ts';

@ApiErrorResponses()
@ApiCookieAuth('session')
@ApiTags('cards')
@Controller('cards')
export class CardsController {
  constructor(@Inject(CardService) private readonly cards: CardService) {}

  @ApiOkResponse({ type: CardListResponseDto })
  @ApiBody({ type: ListCardsDto })
  @Post('list')
  @HttpCode(200)
  async list(@CurrentUser() user: AuthenticatedUser, @ValidatedBody(ListCardsDto) body: ListCardsDto) {
    return successEnvelope(await this.cards.list(user.id, normalizeListCards(body)));
  }

  @ApiOkResponse({ type: CreatedCardResponseDto })
  @ApiBody({ type: CreateCardDto })
  @Post()
  @HttpCode(200)
  async create(@CurrentUser() user: AuthenticatedUser, @ValidatedBody(CreateCardDto) body: CreateCardDto) {
    return successEnvelope(await this.cards.create(user.id, body));
  }
}
