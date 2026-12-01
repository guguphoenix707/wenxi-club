import type { Pool } from 'pg';

export class LockUnavailableError extends Error {}
export interface KeyLock {
  run<T>(key: string, work: () => Promise<T>): Promise<T>;
}

// Session locks require a dedicated connection until the callback finishes.
export function createKeyLock(pool: Pool): KeyLock {
  return {
    async run(key, work) {
      const client = await pool.connect();
      let acquired = false;
      let broken = false;
      try {
        const result = await client.query<{ locked: boolean }>(
          'SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked',
          [key],
        );
        acquired = result.rows[0]?.locked === true;
        if (!acquired) throw new LockUnavailableError('Lock is held');
        return await work();
      } finally {
        if (acquired) {
          try {
            await client.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [key]);
          } catch {
            broken = true;
          }
        }
        client.release(broken);
      }
    },
  };
}
