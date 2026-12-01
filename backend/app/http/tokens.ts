import type { IncomingHttpHeaders } from 'node:http';
import type { createAuthRuntime } from '../auth/create-auth.ts';
import type { AuthConfig } from '../config.ts';
import type { CardRepository } from '../repository/cards.ts';
import type { CardService } from '../service/cards.ts';

export const AUTH_CONFIG = Symbol('AUTH_CONFIG');
export const AUTH_RUNTIME = Symbol('AUTH_RUNTIME');
export const CARD_REPOSITORY = Symbol('CARD_REPOSITORY');
export const CARD_SERVICE = Symbol('CARD_SERVICE');
export const READ_USER_ID = Symbol('READ_USER_ID');

export type AuthRuntime = ReturnType<typeof createAuthRuntime>;
export type ReadUserId = (headers: IncomingHttpHeaders) => Promise<string | null>;

export type ApplicationDependencies = {
  readUserId?: ReadUserId;
  cards?: CardRepository;
};

export type InjectedAuthConfig = AuthConfig | null;
export type InjectedAuthRuntime = AuthRuntime | null;
export type InjectedCardRepository = CardRepository | null;
export type InjectedCardService = CardService | null;
