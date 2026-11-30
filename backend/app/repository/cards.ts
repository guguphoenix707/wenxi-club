import { DatabaseError, type Pool, type PoolClient } from 'pg';

export type NewCard = {
  userId: string;
  title: string;
  body: string;
  referenceAnswer: string;
  category: string | null;
  tags: string[];
  titleHash: string;
};

export type CardRecord = {
  id: string;
  title: string;
  body: string;
  referenceAnswer: string;
  category: string | null;
  tags: string[];
  version: number;
};

export type CreateCardFailure = 'duplicate' | 'inactive' | 'missing';

export type CardRepository = {
  create(card: NewCard): Promise<{ ok: true; card: CardRecord } | { ok: false; reason: CreateCardFailure }>;
};

type CardRow = {
  id: string;
  title: string;
  body: string;
  reference_answer: string;
  category: string | null;
  tags: string[] | null;
  version: string | number;
};

function isDatabaseError(error: unknown, code: string) {
  return error instanceof DatabaseError && error.code === code;
}

function cardFromRow(row: CardRow): CardRecord {
  const { id, title, body, reference_answer: referenceAnswer, category, tags, version: storedVersion } = row;
  const version = Number(storedVersion);
  if (!Number.isSafeInteger(version) || version < 1) throw new Error('card version is invalid');
  if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== 'string')) {
    throw new Error('card tags are invalid');
  }
  return { id, title, body, referenceAnswer, category, tags, version };
}

async function transaction<T>(pool: Pool, run: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      const message = rollbackError instanceof Error ? rollbackError.message : 'unknown';
      console.error('Card transaction rollback failed:', message);
    }
    throw error;
  } finally {
    client.release();
  }
}

export function createCardRepository(pool: Pool): CardRepository {
  return {
    async create(card) {
      try {
        return await transaction(pool, async (client) => {
          const owner = await client.query<{ status: string }>(
            'SELECT status FROM users WHERE id = $1',
            [card.userId],
          );
          const status = owner.rows[0]?.status;
          if (!status) return { ok: false as const, reason: 'missing' as const };
          if (status !== 'active') return { ok: false as const, reason: 'inactive' as const };
          const inserted = await client.query<CardRow>(
            `INSERT INTO cards (user_id, category, tags, title, body, reference_answer, title_hash)
             VALUES ($1, $2, $3::text[], $4, $5, $6, $7)
             RETURNING id, title, body, reference_answer, category, tags, version`,
            [card.userId, card.category, card.tags, card.title, card.body, card.referenceAnswer, card.titleHash],
          );
          const row = inserted.rows[0];
          if (!row) throw new Error('card insert returned no row');
          await client.query(
            'INSERT INTO card_review_states (card_id, user_id) VALUES ($1, $2)',
            [row.id, card.userId],
          );
          return { ok: true as const, card: cardFromRow(row) };
        });
      } catch (error) {
        if (isDatabaseError(error, '23505')) return { ok: false, reason: 'duplicate' };
        if (isDatabaseError(error, '23503')) return { ok: false, reason: 'missing' };
        throw error;
      }
    },
  };
}
