import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { httpFailure } from '../app/http/api-exception-filter.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { API_CODE, RATE_LIMIT_MESSAGE, SERVER_UNAVAILABLE_MESSAGE } from '../app/api/error-messages.ts';
import { normalizeApiJson } from '../app/api/error-response.ts';
import { APIError } from 'better-auth/api';
import { replaceLibraryAuthError } from '../app/auth/api-error.ts';
import { listen } from './http.ts';

test('a declared numeric code is wrapped without a catalog lookup', () => {
  for (const code of [API_CODE.BUSINESS_RULE, String(API_CODE.BUSINESS_RULE)]) {
    const raw = JSON.stringify({ code, message: '密码过长' });
    assert.equal(normalizeApiJson(400, raw), JSON.stringify({
      code: API_CODE.BUSINESS_RULE,
      data: null,
      err: { message: '密码过长' },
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
    err: { message: SERVER_UNAVAILABLE_MESSAGE },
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
    err: { message: RATE_LIMIT_MESSAGE },
  }));
});

test('successful auth JSON is wrapped with code 0', () => {
  assert.equal(normalizeApiJson(200, 'null'), JSON.stringify({
    code: API_CODE.OK,
    data: null,

  }));
  assert.equal(normalizeApiJson(200, JSON.stringify({ url: 'https://example.com' })), JSON.stringify({
    code: API_CODE.OK,
    data: { url: 'https://example.com' },

  }));
});

test('an envelope that is already normalized is left unchanged', () => {
  const raw = JSON.stringify({
    code: API_CODE.SERVER,
    data: null,
    err: { message: SERVER_UNAVAILABLE_MESSAGE },
  });
  assert.equal(normalizeApiJson(500, raw), null);
});

test('redirects and non-json bodies are left unchanged', () => {
  assert.equal(normalizeApiJson(302, ''), null);
  assert.equal(normalizeApiJson(500, 'not-json'), null);
});

test('get-session without a cookie is an empty success', async (t) => {
  const base = await listen(t, {
    DATABASE_URL: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
    BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
    BETTER_AUTH_URL: 'http://localhost:3000',
  });
  const response = await fetch(`${base}/api/auth/get-session`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    code: API_CODE.OK,
    data: null,

  });
});

test('sign-in validation errors leave the server as a business failure', async (t) => {
  const base = await listen(t, {
    DATABASE_URL: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
    BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
    BETTER_AUTH_URL: 'http://localhost:3000',
  });
  const response = await fetch(`${base}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
    body: JSON.stringify({}),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    code: API_CODE.BAD_REQUEST,
    data: null,
    err: { message: '请求参数不正确' },
  });
});


test('exception mapping handles non-errors and preserves authorization status', () => {
  for (const error of [null, undefined, 'failure', new Error('private database details')]) {
    assert.deepEqual(httpFailure(error, '/api/cards/list'), {
      status: 500,
      envelope: { code: API_CODE.SERVER, data: null, err: { message: '服务暂时不可用，请稍后重试' } },
    });
  }
  for (const [exception, status, message] of [
    [new UnauthorizedException(), 401, '请先登录'],
    [new ForbiddenException(), 403, '暂无权限'],
  ] as const) {
    assert.deepEqual(httpFailure(exception, '/api/cards/list'), {
      status, envelope: { code: API_CODE.NOT_OPEN, data: null, err: { message } },
    });
  }
  assert.equal(httpFailure(null, '/api/auth/get-session').envelope.err.message, SERVER_UNAVAILABLE_MESSAGE);
});


test('successful envelopes without err are not wrapped again', () => {
  const raw = JSON.stringify({ code: 0, data: { total: 1 } });
  assert.equal(normalizeApiJson(200, raw), null);
});
