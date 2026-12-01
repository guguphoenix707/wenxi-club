import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Prisma } from '../app/generated/prisma/client.ts';
import { isTitleConflict } from '../app/cards/cards-repository.ts';
import { ListCardsDto } from '../app/cards/contracts/card-dtos.ts';
import { RequestValidationPipe } from '../app/http/validation.ts';
import { createPrismaClient } from '../app/database/prisma.ts';
import { normalizeListCards } from '../app/cards/contracts/list-cards.ts';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { API_CODE } from '../app/api/error-messages.ts';
import type { CardRepository, NewCard } from '../app/cards/cards-repository.ts';
import { createCardRepository } from '../app/cards/cards-repository.ts';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateCardDto } from '../app/cards/contracts/card-dtos.ts';
import { validationOptions } from '../app/http/validation.ts';
import { CardService } from '../app/cards/cards-service.ts';
import { normalizeWhitespace, titleHash } from '../app/cards/card-text.ts';
import { listen } from './http.ts';

function parseCreateCard(input: Partial<CreateCardDto>): CreateCardDto {
  const dto = plainToInstance(CreateCardDto, input);
  const errors = validateSync(dto);
  if (errors.length) throw new ValidationPipe(validationOptions).createExceptionFactory()(errors);
  return dto;
}

function parseListCards(input: Partial<ListCardsDto>) {
  return normalizeListCards(Object.assign(new ListCardsDto(), input));
}

const databaseUrl = 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi';

const coreAuthEnv = {
  DATABASE_URL: databaseUrl,
  BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
  BETTER_AUTH_URL: 'http://localhost:3000',
};

function memoryCards() {
  const saved: NewCard[] = [];
  const repository: CardRepository = {
    async list(_userId, input) {
      return { items: [], page: input.page, pageSize: input.pageSize, total: 0 };
    },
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
  const service = new CardService(memoryCards().repository);
  return service.create('user-1', parseCreateCard({
    title: '  事件循环  ',
    referenceAnswer: 'a\\nb',
    category: '  ',
    tags: [' 高频 ', '高频', '基础'],
  })).then((card) => {
    assert.equal(card.title, '事件循环');
    assert.equal(card.referenceAnswer, 'a\nb');
    assert.equal(card.category, null);
    assert.deepEqual(card.tags, ['高频', '基础']);
  });
});

test('a title longer than 200 characters is rejected', async () => {
  const service = new CardService(memoryCards().repository);
  const title = '题'.repeat(200);
  const saved = await service.create('user-1', {
    title,
    referenceAnswer: '补'.repeat(1000),
    category: '',
    tags: [],
  });
  assert.equal(saved.title, title);
  await assert.rejects(
    async () => parseCreateCard({ title: `${title}题`, referenceAnswer: '', category: '', tags: [] }),
    (error: unknown) => error instanceof BadRequestException &&
      JSON.stringify(error.getResponse()).includes('标题不能超过 200 字'),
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
  assert.deepEqual(await denied.json(), { code: API_CODE.NOT_OPEN, data: null, err: { message: '请先登录' } });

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
      referenceAnswer: '函数记住了定义时的变量',
      category: 'JavaScript',
      tags: ['高频'],
      version: 1,
    },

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
  assert.equal(blank.status, 400);
  assert.deepEqual(await blank.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { message: '请填写题目' } });

  const longTitle = await post(url, JSON.stringify({ title: '题'.repeat(201) }));
  assert.equal(longTitle.status, 400);
  assert.deepEqual(await longTitle.json(), {
    code: API_CODE.BAD_REQUEST, data: null, err: { message: '标题不能超过 200 字' },
  });

  const malformed = await post(url, '{');
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), {
    code: API_CODE.BAD_REQUEST, data: null,
    err: { message: "Body is not valid JSON but content-type is set to 'application/json'" },
  });

  const wrongType = await post(url, JSON.stringify({ tags: '高频' }));
  assert.equal(wrongType.status, 400);

  const text = await fetch(`${url}/api/cards`, {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '题',
  });
  assert.equal(text.status, 400);
  assert.deepEqual(await text.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { message: '请求参数不正确' } });

  const foreign = await post(url, JSON.stringify({ title: '题' }), { origin: 'https://evil.example' });
  assert.equal(foreign.status, 400);
  assert.deepEqual(await foreign.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { message: '请求来源不正确' } });

  const oversized = await post(url, JSON.stringify({ title: '题'.repeat(20_000) }));
  assert.equal(oversized.status, 413);
  assert.deepEqual(await oversized.json(), { code: API_CODE.BAD_REQUEST, data: null, err: { message: '请求内容过大' } });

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
    err: { message: '这道题已经在题库里了' },
  });
  const otherCase = await post(url, JSON.stringify({ title: '同一道题 ' }));
  assert.equal(otherCase.status, 422);

  const disabled = await listen(t, coreAuthEnv, {
    readUserId: async () => 'disabled',
    cards: memoryCards().repository,
  });
  const blocked = await post(disabled, JSON.stringify({ title: '停用账号的题' }));
  assert.equal(blocked.status, 401);
  assert.deepEqual(await blocked.json(), { code: API_CODE.NOT_OPEN, data: null, err: { message: '账号已停用' } });
});

test('cards are unavailable until login is configured', async (t) => {
  const url = await listen(t, {});
  const response = await post(url, JSON.stringify({ title: '题' }));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { code: API_CODE.NOT_OPEN, data: null, err: { message: '登录服务未配置' } });
});

test('creating a card stores the card and its review state together', async () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 2, connectionTimeoutMillis: 2000 });
  const prisma = createPrismaClient(pool);
  const service = new CardService(createCardRepository(prisma));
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
      referenceAnswer: '调用栈清空后\\n再处理任务队列',
      category: ' JavaScript ',
      tags: ['高频', ' 高频 ', '基础'],
    }));
    const stored = await pool.query<{
      title: string;
      reference_answer: string;
      category: string | null;
      tags: string[];
      title_hash: string;
      version: string;
      stage: string;
      state_version: string;
    }>(
      `SELECT cards.title, cards.reference_answer, cards.category, cards.tags,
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
      referenceAnswer: '',
      category: '',
      tags: [],
    });
    assert.notEqual(other.id, created.id);

    const list = await service.list(userId, parseListCards({}));
    assert.deepEqual(list, {
      items: [{ id: created.id, title: created.title, category: 'JavaScript',
        tags: ['高频', '基础'], stage: 'new', nextReviewAt: null }],
      page: 1, pageSize: 20, total: 1,
    });
    assert.deepEqual(await service.list(userId, parseListCards({ page: 2, pageSize: 1 })),
      { items: [], page: 2, pageSize: 1, total: 1 });
    assert.equal((await service.list(userId, parseListCards({ keyword: '事件', category: 'JavaScript' }))).total, 1);
    for (const filter of [{ keyword: '%' }, { keyword: "' OR true --" }, { category: 'Python' }]) {
      assert.equal((await service.list(userId, parseListCards(filter))).total, 0);
    }
    const secondCard = await service.create(userId, parseCreateCard({ title: '第二道分页题 100%_\\ Path' }));
    for (const keyword of ['100%', '%_', '\\', 'path']) {
      const matching = await service.list(userId, parseListCards({ keyword }));
      assert.equal(matching.total, 1);
      assert.equal(matching.items[0]?.id, secondCard.id);
    }
    await pool.query(`UPDATE card_review_states SET stage = 'review', stability = 1, difficulty = 5,
      last_reviewed_at = '2026-01-01T00:00:00Z', next_review_at = '2026-01-02T00:00:00Z',
      algorithm_version = 'test' WHERE card_id = $1`, [secondCard.id]);
    const scheduled = await service.list(userId, parseListCards({ keyword: '第二道' }));
    assert.equal(scheduled.items[0]?.stage, 'review');
    assert.equal(scheduled.items[0]?.nextReviewAt, '2026-01-02T00:00:00.000Z');
    await pool.query("UPDATE cards SET created_at = '2020-01-01T00:00:00Z' WHERE id = $1", [created.id]);
    const firstPage = await service.list(userId, parseListCards({ pageSize: 1 }));
    const secondPage = await service.list(userId, parseListCards({ page: 2, pageSize: 1 }));
    assert.equal(firstPage.total, 2);
    assert.equal(firstPage.items[0]?.id, secondCard.id);
    assert.equal(secondPage.items[0]?.id, created.id);
    await pool.query('UPDATE cards SET deleted_at = now() WHERE id = $1', [secondCard.id]);
    await pool.query('UPDATE cards SET deleted_at = now() WHERE id = $1', [created.id]);
    assert.equal((await service.list(userId, parseListCards({}))).total, 0);


    await assert.rejects(
      () => service.create(disabledId, { title: '不能保存', referenceAnswer: '', category: '', tags: [] }),
      { message: '账号已停用' },
    );
    await assert.rejects(
      () => service.create(randomUUID(), { title: '不存在的用户', referenceAnswer: '', category: '', tags: [] }),
      { message: 'card user is missing' },
    );
    const absent = await pool.query("SELECT id FROM cards WHERE title = '不存在的用户'");
    assert.equal(absent.rowCount, 0);
    const disabledCards = await pool.query('SELECT id FROM cards WHERE user_id = $1', [disabledId]);
    assert.equal(disabledCards.rowCount, 0);
  } finally {
    for (const userId of userIds) {
      await pool.query('DELETE FROM card_review_states WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM cards WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM users WHERE id = $1', [userId]);
    }
    await prisma.$disconnect();
    // Disconnecting Prisma must not close Better Auth's shared pool.
    await pool.query('SELECT 1');
    await pool.end();
  }
});


test('list validates pagination and filter types', async () => {
  assert.deepEqual(parseListCards({}), { page: 1, pageSize: 20, keyword: '', category: '' });
  for (const value of [null, [], { page: 0 }, { page: 1.5 }, { page: '1' },
    { pageSize: 101 }, { pageSize: 0 }, { keyword: [] }, { category: 1 },
    { page: Number.MAX_SAFE_INTEGER, pageSize: 100 }]) {
    await assert.rejects(async () => {
      const validated = await new RequestValidationPipe().transform(value, { type: 'custom', data: ListCardsDto as unknown as string });
      normalizeListCards(validated);
    }, { status: 400 });
  }
});

test('list requires a session, ignores client userId and returns the list envelope', async (t) => {
  const repository = memoryCards().repository;
  repository.list = async (userId, input) => {
    assert.equal(userId, 'user-1');
    assert.deepEqual(input, { page: 1, pageSize: 20, keyword: '', category: '' });
    return { items: [], page: 1, pageSize: 20, total: 0 };
  };
  const url = await listen(t, coreAuthEnv, { readUserId: async () => 'user-1', cards: repository });
  const request = (base: string, body: object) => fetch(`${base}/api/cards/list`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const response = await request(url, { userId: 'someone-else' });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    code: 0, data: { items: [], page: 1, pageSize: 20, total: 0 },
  });
  assert.equal((await request(url, { pageSize: 101 })).status, 400);
  const signedOut = await listen(t, coreAuthEnv, { readUserId: async () => null, cards: repository });
  assert.equal((await request(signedOut, {})).status, 401);
});


test('unexpected list failures use the common error response', async (t) => {
  const repository = memoryCards().repository;
  repository.list = async () => { throw null; };
  const url = await listen(t, coreAuthEnv, { readUserId: async () => 'user-1', cards: repository });
  const response = await fetch(`${url}/api/cards/list`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(response.status, 500);
  assert.ok(response.headers.get('x-request-id'));
  assert.deepEqual(await response.json(), {
    code: API_CODE.SERVER, data: null, err: { message: '服务暂时不可用，请稍后重试' },
  });
});


test('only the active title constraint is reported as a duplicate question', () => {
  const error = (code: string, meta: Record<string, unknown>) => new Prisma.PrismaClientKnownRequestError('constraint failure', {
    code, meta, clientVersion: 'test',
  });
  assert.equal(isTitleConflict(error('P2002', { target: ['user_id', 'title_hash'] })), true);
  assert.equal(isTitleConflict(error('P2002', { target: 'cards_active_title_uk' })), true);
  assert.equal(isTitleConflict(error('P2002', { target: ['id'] })), false);
  assert.equal(isTitleConflict(error('P2003', { target: 'cards_user_id_fkey' })), false);
});


test('a request passes through DTO validation once', async (t) => {
  const validate = t.mock.method(ValidationPipe.prototype, 'transform');
  const url = await listen(t, coreAuthEnv, { readUserId: async () => 'user-1', cards: memoryCards().repository });
  const response = await fetch(`${url}/api/cards/list`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(response.status, 200);
  assert.equal(validate.mock.callCount(), 1);
});
