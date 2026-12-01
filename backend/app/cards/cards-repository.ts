import type { CardList, CardListItem, ListCardsInput } from './contracts/list-cards.ts';
import { Prisma, type PrismaClient } from '../generated/prisma/client.ts';

export type NewCard = {
  userId: string;
  title: string;
  referenceAnswer: string;
  category: string | null;
  tags: string[];
  titleHash: string;
};

export type CardRecord = {
  id: string;
  title: string;
  referenceAnswer: string;
  category: string | null;
  tags: string[];
  version: number;
};

export type CreateCardFailure = 'duplicate' | 'inactive' | 'missing';

export type CardRepository = {
  list(userId: string, input: ListCardsInput): Promise<CardList>;
  create(card: NewCard): Promise<{ ok: true; card: CardRecord } | { ok: false; reason: CreateCardFailure }>;
};

function reviewStage(stage: string): CardListItem['stage'] {
  switch (stage) {
    case 'new':
    case 'learning':
    case 'review':
    case 'relearning':
      return stage;
    default:
      throw new Error('card review stage is invalid');
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
}

export function isTitleConflict(error: Prisma.PrismaClientKnownRequestError): boolean {
  if (error.code !== 'P2002') return false;
  const target = error.meta?.target;
  const constraint = asRecord(asRecord(asRecord(error.meta?.driverAdapterError)?.cause)?.constraint);
  return (
    target === 'cards_active_title_uk' ||
    constraint?.index === 'cards_active_title_uk' ||
    (Array.isArray(target) &&
      target.length === 2 &&
      target.includes('user_id') &&
      target.includes('title_hash'))
  );
}

const cardListSelect = {
  id: true,
  title: true,
  category: true,
  tags: true,
  reviewStates: { select: { stage: true, nextReviewAt: true } },
} satisfies Prisma.CardSelect;

function listItemFromCard({
  reviewStates,
  ...card
}: Prisma.CardGetPayload<{ select: typeof cardListSelect }>): CardListItem {
  const state = reviewStates[0];
  if (!state) throw new Error('card review state is missing');
  return {
    ...card,
    stage: reviewStage(state.stage),
    nextReviewAt: state.nextReviewAt?.toISOString() ?? null,
  };
}

export function createCardRepository(prisma: PrismaClient): CardRepository {
  return {
    async list(userId, { page, pageSize, keyword, category }) {
      // Escape LIKE metacharacters so search remains a literal substring search.
      const search = keyword.replace(/[\\%_]/g, '\\$&');
      const where: Prisma.CardWhereInput = {
        userId,
        deletedAt: null,
        reviewStates: { some: { userId } },
        ...(keyword ? { title: { contains: search, mode: 'insensitive' } } : {}),
        ...(category ? { category } : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.card.count({ where }),
        prisma.card.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: cardListSelect,
        }),
      ]);
      const items = rows.map(listItemFromCard);
      return { items, page, pageSize, total };
    },
    async create(card) {
      try {
        return await prisma.$transaction(async (tx) => {
          const owner = await tx.user.findUnique({ where: { id: card.userId }, select: { status: true } });
          if (!owner) return { ok: false as const, reason: 'missing' as const };
          if (owner.status !== 'active') return { ok: false as const, reason: 'inactive' as const };
          const saved = await tx.card.create({
            data: card,
            select: {
              id: true,
              title: true,
              referenceAnswer: true,
              category: true,
              tags: true,
              version: true,
            },
          });
          await tx.cardReviewState.create({ data: { cardId: saved.id, userId: card.userId } });
          const version = Number(saved.version);
          if (!Number.isSafeInteger(version) || version < 1) throw new Error('card version is invalid');
          return { ok: true as const, card: { ...saved, version } };
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (isTitleConflict(error)) return { ok: false, reason: 'duplicate' };
        }
        throw error;
      }
    },
  };
}
