import { Module, type DynamicModule } from '@nestjs/common';
import { AUTH_RUNTIME, CARD_REPOSITORY, CARD_SERVICE, type AuthRuntime, type InjectedCardRepository } from '../http/tokens.ts';
import { createCardRepository, type CardRepository } from '../repository/cards.ts';
import { createCardService } from '../service/cards.ts';
import { CardsController } from './cards-controller.ts';

@Module({})
export class CardsModule {
  static register(authModule: DynamicModule, repository?: CardRepository): DynamicModule {
    return {
      module: CardsModule,
      imports: [authModule],
      controllers: [CardsController],
      providers: [
        {
          provide: CARD_REPOSITORY,
          useFactory: (runtime: AuthRuntime | null) => repository ?? (runtime ? createCardRepository(runtime.prisma) : null),
          inject: [AUTH_RUNTIME],
        },
        {
          provide: CARD_SERVICE,
          useFactory: (cards: InjectedCardRepository) => cards ? createCardService(cards) : null,
          inject: [CARD_REPOSITORY],
        },
      ],
    };
  }
}
