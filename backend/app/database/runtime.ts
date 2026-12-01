import { createKeyLock } from './key-lock.ts';
import { Pool } from 'pg';
import { createPrismaClient } from './prisma.ts';

export function createDatabaseRuntime(databaseUrl: string) {
  const pool = new Pool({ connectionString: databaseUrl, max: 10 });
  const locks = new Pool({ connectionString: databaseUrl, max: 2, connectionTimeoutMillis: 5000 });
  const prisma = createPrismaClient(pool);
  return {
    pool,
    locks: createKeyLock(locks),
    prisma,
    async close() {
      try {
        await prisma.$disconnect();
      } finally {
        await Promise.all([pool.end(), locks.end()]);
      }
    },
  };
}
export type DatabaseRuntime = ReturnType<typeof createDatabaseRuntime>;
export const DATABASE = Symbol('DATABASE');
