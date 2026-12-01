import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { API_CODE } from '../app/api/error-messages.ts';
import type { CardRepository, NewCard } from '../app/repository/cards.ts';
import { createCardRepository } from '../app/repository/cards.ts';
import { parseCreateCard } from '../app/contracts/create-card.ts';
import { createCardService } from '../app/service/cards.ts';
import { normalizeWhitespace, titleHash } from '../app/service/card-text.ts';
import { listen } from './http.ts';

const databaseUrl = 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi';

const coreAuthEnv = {
  DATABASE_URL: databaseUrl,
  BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
  BETTER_AUTH_URL: 'http://localhost:3000',
};

function memoryCards() {
  const saved: NewCard[] = [];
  const repository: CardRepository = {
    async create(card) {
      if (card.userId === 'disabled') return { ok: false, reason: 'inactive' };
      if (card.userId === 'missing') return { ok: false, reason: 'missing' };
      const duplicate = saved.some((item) => item.userId === card.userId && item.titleHash === card.titleHash);
      if (duplicate) return { ok: false, reason: 'duplicate' };
      saved.push(card);
      return {
        ok: true,
        card: {
          id: `card-${saved.length}`,
          title: card.title,
          body: card.body,
          referenceAnswer: card.referenceAnswer,
          category: card.category,
          tags: card.tags,
          version: 1,
        },
      };
    },
  };
  return { saved, repository };
}

function post(url: string, body: string, headers: Record<string, string> = {}) {
  return fetch(`${url}/api/cards`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body,
  });
}

test('card text keeps case and newlines', () => {
  assert.equal(normalizeWhitespace('第一行\\n第二行\r\n', { literalNewlines: true }), '第一行\n第二行');
  assert.equal(titleHash('温习'), createHash('sha256').update('温习').digest('hex'));
  const service = createCardService(memoryCards().repository);
  return service.create('user-1', parseCreateCard({
    title: '  事件循环  ',
    body: '  React 事件循环  ',
    referenceAnswer: 'a\\nb',
    category: '  ',
    tags: [' 高频 ', '高频', '基础'],
  })).then((card) => {
    assert.equal(card.title, '事件循环');
    assert.equal(card.body, 'React 事件循环');
    assert.equal(card.referenceAnswer, 'a\nb');
    assert.equal(card.category, null);
    assert.deepEqual(card.tags, ['高频', '基础']);
  });
});

test('title and body are limited separately', async () => {
  const service = createCardService(memoryCards().repository);
  const title = '题'.repeat(200);
  const body = '答'.repeat(1000);
  const saved = await service.create('user-1', {
    title,
    body,
    referenceAnswer: '补'.repeat(1000),
    category: '',
    tags: [],
  });
  assert.equal(saved.title, title);
  assert.equal(saved.body, body);
  await assert.rejects(
    () => service.create('user-1', { title: `${title}题`, body, referenceAnswer: '', category: '', tags: [] }),
    { message: '标题不能超过 200 字' },
  );
  await assert.rejects(
    () => service.create('user-1', { title, body: `${body}答`, referenceAnswer: '', category: '', tags: [] }),
    { message: '正文不能超过 1000 字' },
  );
});

test('create card requires a session and stores only the session user', async (t) => {
  const cards = memoryCards();
  const url = await listen(t, coreAuthEnv, {
    readUserId: async () => 'user-1',
    cards: cards.repository,
  });
  const signedOutUrl = await listen(t, coreAuthEnv, {
    readUserId: async () => null,
    cards: cards.repository,
  });
  const denied = await post(
    signedOutUrl,
    JSON.stringify({ title: '闭包是什么', userId: 'user-1' }),
  );
  assert.equal(denied.status, 401);
  assert.deepEqual(await denied.json(), { code: API_CODE.NOT_OPEN, data: null, err: { msg: '请先登录' } });

  const created = await post(url, JSON.stringify({
    title: '闭包是什么',
    referenceAnswer: '函数记住了定义时的变量',
    category: 'JavaScript',
    tags: ['高频', ' 高频 '],
    userId: 'someone-else',
  }));
  assert.equal(created.status, 200);
  assert.deepEqual(await created.json(), {
    code: API_CODE.OK,
    data: {
      id: 'card-1',
      title: '闭包是什么',
      body: '',
      referenceAnswer: '函数记住了定义时的变量',
      category: 'JavaScript',
      tags: ['高频'],
      version: 1,
    },
    err: { msg: '' },
  });
  assert.equal(cards.saved[0]?.userId, 'user-1');
  assert.equal(cards.saved.length, 1);
});

test('invalid card requests stay client errors', async (t) => {
  const url = await listen(t, coreAuthEnv, {
    readUserId: async () => 'user-1',
    cards: memoryCards().repository,
  });
  const blank = await post(url, JSON.stringify({ title: '  \n  ' }));
  assert.equal(blank.status, 422);
  assert.deepEqual(await blank.json(), { code: API_CODE.BUSINESS_RULE, data: null, err: { msg: '请填写题目' } });

  const malformed = await post(url, '{');
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { msg: '请求参数不正确' } });

  const wrongType = await post(url, JSON.stringify({ body: '题', tags: '高频' }));
  assert.equal(wrongType.status, 400);

  const text = await fetch(`${url}/api/cards`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '题',
  });
  assert.equal(text.status, 400);
  assert.deepEqual(await text.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { msg: '请求参数不正确' } });

  const foreign = await post(url, JSON.stringify({ title: '题' }), { origin: 'https://evil.example' });
  assert.equal(foreign.status, 400);
  assert.deepEqual(await foreign.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { msg: '请求来源不正确' } });

  const oversized = await post(url, JSON.stringify({ body: '题'.repeat(20_000) }));
  assert.equal(oversized.status, 413);
  assert.deepEqual(await oversized.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { msg: '请求内容过大' } });

  const method = await fetch(`${url}/api/cards`);
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'POST');
});

test('a repeated question is rejected and a disabled account cannot save', async (t) => {
  const url = await listen(t, coreAuthEnv, {
    readUserId: async () => 'user-1',
    cards: memoryCards().repository,
  });
  const first = await post(url, JSON.stringify({ title: '同一道题' }));
  assert.equal(first.status, 200);
  const second = await post(url, JSON.stringify({ title: '同一道题' }));
  assert.equal(second.status, 422);
  assert.deepEqual(await second.json(), {
    code: API_CODE.BUSINESS_RULE,
    data: null,
    err: { msg: '这道题已经在题库里了' },
  });
  const otherCase = await post(url, JSON.stringify({ title: '同一道题 ' }));
  assert.equal(otherCase.status, 422);

  const disabled = await listen(t, coreAuthEnv, {
    readUserId: async () => 'disabled',
    cards: memoryCards().repository,
  });
  const blocked = await post(disabled, JSON.stringify({ title: '停用账号的题' }));
  assert.equal(blocked.status, 401);
  assert.deepEqual(await blocked.json(), { code: API_CODE.NOT_OPEN, data: null, err: { msg: '账号已停用' } });
});

test('cards are unavailable until login is configured', async (t) => {
  const url = await listen(t, {});
  const response = await post(url, JSON.stringify({ body: '题' }));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { code: API_CODE.NOT_OPEN, data: null, err: { msg: '登录服务未配置' } });
});

test('creating a card stores the card and its review state together', async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 2, connectionTimeoutMillis: 2000 });
  const service = createCardService(createCardRepository(pool));
  const userIds: string[] = [];
  const insertUser = async (status: string) => {
    const email = `card-${randomUUID()}@example.com`;
    const inserted = await pool.query<{ id: string }>(
      `INSERT INTO users (nickname, email, email_verified, status)
       VALUES ('卡片测试', $1, true, $2)
       RETURNING id`,
      [email, status],
    );
    const id = inserted.rows[0]?.id;
    assert.ok(id);
    userIds.push(id);
    return id;
  };
  try {
    const userId = await insertUser('active');
    const otherId = await insertUser('active');
    const disabledId = await insertUser('disabled');
    const created = await service.create(userId, parseCreateCard({
      title: '  请解释事件循环  ',
      body: '',
      referenceAnswer: '调用栈清空后\\n再处理任务队列',
      category: ' JavaScript ',
      tags: ['高频', ' 高频 ', '基础'],
    }));
    const stored = await pool.query<{
      title: string;
      body: string;
      reference_answer: string;
      category: string | null;
      tags: string[];
      title_hash: string;
      version: string;
      stage: string;
      state_version: string;
    }>(
      `SELECT cards.title, cards.body, cards.reference_answer, cards.category, cards.tags,
              cards.title_hash, cards.version, card_review_states.stage,
              card_review_states.version AS state_version
       FROM cards
       JOIN card_review_states ON card_review_states.card_id = cards.id
         AND card_review_states.user_id = cards.user_id
       WHERE cards.id = $1 AND cards.user_id = $2`,
      [created.id, userId],
    );
    assert.equal(stored.rowCount, 1);
    assert.deepEqual(stored.rows[0], {
      title: '请解释事件循环',
      body: '',
      reference_answer: '调用栈清空后\n再处理任务队列',
      category: 'JavaScript',
      tags: ['高频', '基础'],
      title_hash: titleHash('请解释事件循环'),
      version: '1',
      stage: 'new',
      state_version: '0',
    });

    await assert.rejects(
      () => service.create(userId, {
        title: '请解释事件循环',
        body: '',
        referenceAnswer: '另一份答案',
        category: '',
        tags: [],
      }),
      { message: '这道题已经在题库里了' },
    );
    const remaining = await pool.query('SELECT id FROM cards WHERE user_id = $1', [userId]);
    const states = await pool.query('SELECT card_id FROM card_review_states WHERE user_id = $1', [userId]);
    assert.equal(remaining.rowCount, 1);
    assert.equal(states.rowCount, 1);

    const other = await service.create(otherId, {
      title: '另一道题',
      body: '',
      referenceAnswer: '',
      category: '',
      tags: [],
    });
    assert.notEqual(other.id, created.id);

    await assert.rejects(
      () => service.create(disabledId, { title: '不能保存', body: '', referenceAnswer: '', category: '', tags: [] }),
      { message: '账号已停用' },
    );
    await assert.rejects(
      () => service.create(randomUUID(), { title: '不存在的用户', body: '', referenceAnswer: '', category: '', tags: [] }),
      { message: 'card user is missing' },
    );
    const absent = await pool.query("SELECT id FROM cards WHERE body = '不存在的用户'");
    assert.equal(absent.rowCount, 0);
    const disabledCards = await pool.query('SELECT id FROM cards WHERE user_id = $1', [disabledId]);
    assert.equal(disabledCards.rowCount, 0);
  } finally {
    for (const userId of userIds) {
      await pool.query('DELETE FROM card_review_states WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM cards WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    }
    await pool.end();
  }
});
