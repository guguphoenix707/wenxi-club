import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { createHandler } from '../app/api/handler.ts';
import { API_CODE, RATE_LIMIT_MESSAGE, SERVER_UNAVAILABLE_MESSAGE } from '../app/api/error-messages.ts';
import { normalizeApiJson } from '../app/api/error-response.ts';
import { APIError } from 'better-auth/api';
import { replaceLibraryAuthError } from '../app/auth/api-error.ts';

test('a declared numeric code is wrapped without a catalog lookup', () => {
  for (const code of [API_CODE.BUSINESS_RULE, String(API_CODE.BUSINESS_RULE)]) {
    const raw = JSON.stringify({ code, message: '密码过长' });
    assert.equal(normalizeApiJson(400, raw), JSON.stringify({
      code: API_CODE.BUSINESS_RULE,
      data: null,
      err: { msg: '密码过长' },
    }));
  }
});

test('library string codes are not matched in the HTTP layer', () => {
  const raw = JSON.stringify({
    code: 'INVALID_EMAIL_OR_PASSWORD',
    message: 'Invalid email or password',
  });
  assert.equal(normalizeApiJson(401, raw), JSON.stringify({
    code: API_CODE.SERVER,
    data: null,
    err: { msg: SERVER_UNAVAILABLE_MESSAGE },
  }));
});

test('auth assigns a category when a library error is defined', () => {
  const error = APIError.from('BAD_REQUEST', { code: 'VALIDATION_ERROR', message: 'Invalid body' });
  const next = replaceLibraryAuthError(error);
  assert.equal(next.body?.code, API_CODE.BAD_REQUEST);
  assert.equal(next.body?.message, '请求参数不正确');
});

test('rate limit responses use 40009', () => {
  const raw = JSON.stringify({ message: 'Too many requests. Please try again later.' });
  assert.equal(normalizeApiJson(429, raw), JSON.stringify({
    code: API_CODE.RATE_LIMIT,
    data: null,
    err: { msg: RATE_LIMIT_MESSAGE },
  }));
});

test('successful auth JSON is wrapped with code 0', () => {
  assert.equal(normalizeApiJson(200, 'null'), JSON.stringify({
    code: API_CODE.OK,
    data: null,
    err: { msg: '' },
  }));
  assert.equal(normalizeApiJson(200, JSON.stringify({ url: 'https://example.com' })), JSON.stringify({
    code: API_CODE.OK,
    data: { url: 'https://example.com' },
    err: { msg: '' },
  }));
});

test('an envelope that is already normalized is left unchanged', () => {
  const raw = JSON.stringify({
    code: API_CODE.SERVER,
    data: null,
    err: { msg: SERVER_UNAVAILABLE_MESSAGE },
  });
  assert.equal(normalizeApiJson(500, raw), null);
});

test('redirects and non-json bodies are left unchanged', () => {
  assert.equal(normalizeApiJson(302, ''), null);
  assert.equal(normalizeApiJson(500, 'not-json'), null);
});

test('get-session without a cookie is an empty success', async (t) => {
  const { handler, close } = createHandler({
    DATABASE_URL: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
    BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
    BETTER_AUTH_URL: 'http://localhost:3000',
  });
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.closeAllConnections();
      server.close((error) => error ? reject(error) : resolve());
    });
    await close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/get-session`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    code: API_CODE.OK,
    data: null,
    err: { msg: '' },
  });
});

test('sign-in validation errors leave the server as a business failure', async (t) => {
  const { handler, close } = createHandler({
    DATABASE_URL: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
    BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
    BETTER_AUTH_URL: 'http://localhost:3000',
  });
  const server = createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.closeAllConnections();
      server.close((error) => error ? reject(error) : resolve());
    });
    await close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    code: API_CODE.BAD_REQUEST,
    data: null,
    err: { msg: '请求参数不正确' },
  });
});
