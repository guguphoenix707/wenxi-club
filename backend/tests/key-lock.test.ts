import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { createKeyLock, LockUnavailableError } from '../app/database/key-lock.ts';

test('key locks exclude other connections and release after success or failure', async () => {
  const pool = new Pool({ connectionString: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi', max: 2 });
  const first = createKeyLock(pool);
  const second = createKeyLock(pool);
  const key = randomUUID();
  try {
    await first.run(key, async () => {
      await assert.rejects(second.run(key, async () => {}), LockUnavailableError);
    });
    await assert.rejects(first.run(key, async () => { throw new Error('failed callback'); }), /failed callback/);
    assert.equal(await second.run(key, async () => 'released'), 'released');
  } finally { await pool.end(); }
});
