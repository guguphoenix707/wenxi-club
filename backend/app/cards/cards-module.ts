import { DATABASE, type DatabaseRuntime } from '../database/runtime.ts';
import { Module, type DynamicModule } from '@nestjs/common';
import { CARD_REPOSITORY } from './tokens.ts';
import { createCardRepository, type CardRepository } from './cards-repository.ts';
import { CardService } from './cards-service.ts';
import { CardsController } from './cards-controller.ts';

@Module({})
export class CardsModule {
  static register(databaseModule: DynamicModule, repository?: CardRepository): DynamicModule {
    return {
      module: CardsModule,
      imports: [databaseModule],
      controllers: [CardsController],
      providers: [
        {
          provide: CARD_REPOSITORY,
          useFactory: (runtime: DatabaseRuntime | null) =>
            repository ?? (runtime ? createCardRepository(runtime.prisma) : null),
          inject: [DATABASE],
        },
        CardService,
      ],
    };
  }
}
