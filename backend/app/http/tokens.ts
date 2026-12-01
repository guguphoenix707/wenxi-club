import type { ReadUserId } from '../auth/tokens.ts';
import type { CardRepository } from '../cards/cards-repository.ts';
export type ApplicationDependencies = {
  readUserId?: ReadUserId;
  cards?: CardRepository;
};
