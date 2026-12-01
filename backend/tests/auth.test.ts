import { AppError } from '../app/app-error.ts';
import { authApiError } from '../app/auth/api-error.ts';
import { createApplication } from '../app/http/create-application.ts';
import { AUTH_RUNTIME, type AuthRuntime } from '../app/auth/tokens.ts';
import { createDatabaseRuntime } from '../app/database/runtime.ts';
import { APIError } from 'better-auth/api';
import { createAuthRuntime } from '../app/auth/create-auth.ts';
import { SessionService } from '../app/auth/session.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasWeChatAuth, readAuthConfig } from '../app/config.ts';
import { allowSessionForStatus } from '../app/auth/session-policy.ts';
import { mapWeChatProfileToUser } from '../app/auth/wechat-profile.ts';
import { listen } from './http.ts';

const coreAuthEnv = {
  DATABASE_URL: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
  BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32',
  BETTER_AUTH_URL: 'http://localhost:3000',
};

const completeAuthEnv = {
  ...coreAuthEnv,
  WECHAT_APP_ID: 'wx-test-app-id',
  WECHAT_APP_SECRET: 'wx-test-app-secret',
};

test('auth config is absent until every required value is valid', () => {
  assert.equal(readAuthConfig({}), null);
  assert.equal(readAuthConfig({ ...completeAuthEnv, BETTER_AUTH_SECRET: 'short' }), null);
  assert.equal(readAuthConfig({ ...completeAuthEnv, BETTER_AUTH_URL: 'not-a-url' }), null);
  const config = readAuthConfig(completeAuthEnv);
  assert.deepEqual(config, {
    databaseUrl: completeAuthEnv.DATABASE_URL,
    secret: completeAuthEnv.BETTER_AUTH_SECRET,
    baseURL: 'http://localhost:3000',
    wechatAppId: completeAuthEnv.WECHAT_APP_ID,
    wechatAppSecret: completeAuthEnv.WECHAT_APP_SECRET,
  });
});

test('auth config does not require WeChat credentials', () => {
  const config = readAuthConfig(coreAuthEnv);
  assert.deepEqual(config, {
    databaseUrl: coreAuthEnv.DATABASE_URL,
    secret: coreAuthEnv.BETTER_AUTH_SECRET,
    baseURL: 'http://localhost:3000',
    wechatAppId: null,
    wechatAppSecret: null,
  });
  assert.equal(config && hasWeChatAuth(config), false);
  const partial = readAuthConfig({ ...coreAuthEnv, WECHAT_APP_ID: 'wx-only-id' });
  assert.equal(partial?.wechatAppId, null);
  assert.equal(partial && hasWeChatAuth(partial), false);
});

test('WeChat profile mapping never marks email as verified', () => {
  const withoutUnion = mapWeChatProfileToUser(
    {
      nickname: ' 阿信 ',
      headimgurl: 'https://example.com/avatar.png',
      openid: 'openid-1',
    },
    'wx-platform',
  );
  assert.equal(withoutUnion.emailVerified, false);
  assert.equal(withoutUnion.name, '阿信');
  assert.equal(withoutUnion.wechatUnionid, undefined);
  assert.equal(withoutUnion.wechatPlatformId, undefined);

  const withUnion = mapWeChatProfileToUser(
    {
      nickname: '',
      unionid: 'union-1',
      openid: 'openid-1',
    },
    'wx-platform',
  );
  assert.equal(withUnion.emailVerified, false);
  assert.equal(withUnion.name, '微信用户');
  assert.equal(withUnion.wechatUnionid, 'union-1');
  assert.equal(withUnion.wechatPlatformId, 'wx-platform');
});

test('disabled users cannot create a session', () => {
  assert.equal(allowSessionForStatus('active'), true);
  assert.equal(allowSessionForStatus('disabled'), false);
  assert.equal(allowSessionForStatus(undefined), false);
});

test('login methods hide WeChat when credentials are absent', async (t) => {
  const base = await listen(t, coreAuthEnv);
  const response = await fetch(`${base}/api/auth/login-methods`, {
    headers: { origin: 'https://evil.example' },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    code: 0,
    data: { emailPassword: true, wechat: false },
  });
  const post = await fetch(`${base}/api/auth/login-methods`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assert.deepEqual(await post.json(), { code: 40000, data: null, err: { message: '请求方法不支持' } });
});

test('mutating requests reject a foreign origin before the handler', async (t) => {
  const base = await listen(t, coreAuthEnv);
  const response = await fetch(`${base}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
    // The origin gate must run before parsing even an invalid JSON body.
    body: '{',
  });
  assert.equal(response.status, 400);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(response.headers.get('x-request-id'));
  assert.deepEqual(await response.json(), { code: 40000, data: null, err: { message: '请求来源不正确' } });
});

test('auth routes return AUTH_NOT_CONFIGURED when env is missing', async (t) => {
  const base = await listen(t, {});
  const response = await fetch(`${base}/api/auth/get-session`);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.deepEqual(body, { code: 40100, data: null, err: { message: '登录服务未配置' } });
  assert.ok(response.headers.get('x-request-id'));
  const loginMethods = await fetch(`${base}/api/auth/login-methods`, { method: 'POST' });
  assert.equal(loginMethods.status, 503);
  assert.deepEqual(await loginMethods.json(), {
    code: 40100,
    data: null,
    err: { message: '登录服务未配置' },
  });
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
});

test('session reader uses returned user status and propagates cookies without extra queries', async (t) => {
  const config = readAuthConfig(coreAuthEnv);
  assert.ok(config);
  const database = createDatabaseRuntime(config.databaseUrl);
  const runtime = createAuthRuntime(config, { database });
  t.after(() => database.close());
  const sessions = new SessionService(runtime);
  let session: { user: { id: string; status: string } } | null = { user: { id: 'user-1', status: 'active' } };
  const responseHeaders = new Headers();
  responseHeaders.append('set-cookie', 'session=renewed; HttpOnly');
  const getSession = t.mock.method(runtime.auth.api, 'getSession', async () => ({
    response: session,
    headers: responseHeaders,
  }));
  let cookies: string[] = [];
  assert.deepEqual(
    await sessions.getCurrentUser({ cookie: 'session=test' }, (value) => {
      cookies = value;
    }),
    { id: 'user-1' },
  );
  assert.equal(getSession.mock.calls[0]?.arguments[0]?.headers.get('cookie'), 'session=test');
  assert.equal(getSession.mock.calls[0]?.arguments[0]?.returnHeaders, true);
  assert.deepEqual(cookies, ['session=renewed; HttpOnly']);
  session = { user: { id: 'user-1', status: 'disabled' } };
  assert.equal(await sessions.getCurrentUser({}), null);
  session = null;
  assert.equal(await sessions.getCurrentUser({ 'x-user-id': 'user-1' }), null);
  assert.equal(getSession.mock.callCount(), 3);
  getSession.mock.mockImplementation(async () => {
    throw new Error('database unavailable');
  });
  await assert.rejects(sessions.getCurrentUser({}), /database unavailable/);
  getSession.mock.mockImplementation(async () => {
    throw APIError.from('INTERNAL_SERVER_ERROR', { code: 'INTERNAL_ERROR', message: 'auth unavailable' });
  });
  await assert.rejects(sessions.getCurrentUser({}), /auth unavailable/);
  getSession.mock.mockImplementation(async () => {
    throw APIError.from('UNAUTHORIZED', { code: 'INVALID_SESSION', message: 'invalid session' });
  });
  assert.equal(await sessions.getCurrentUser({}), null);
  assert.equal(await new SessionService(null).getCurrentUser({}), null);
});

test('the guard forwards renewed and cleared cookies to business responses', async (t) => {
  const app = await createApplication(coreAuthEnv, {
    cards: {
      async create() {
        throw new Error('unused');
      },
      async list(_id, input) {
        return { items: [], page: input.page, pageSize: input.pageSize, total: 0 };
      },
    },
  });
  t.after(() => app.close());
  const runtime = app.get<AuthRuntime>(AUTH_RUNTIME);
  const headers = new Headers({ 'set-cookie': 'session=renewed; HttpOnly' });
  let session: { user: { id: string; status: string } } | null = { user: { id: 'user-1', status: 'active' } };
  t.mock.method(runtime.auth.api, 'getSession', async () => ({ response: session, headers }));
  const response = await app.inject({ method: 'POST', url: '/api/cards/list', payload: {} });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.headers['set-cookie'], ['session=renewed; HttpOnly']);
  session = null;
  headers.set('set-cookie', 'session=; Max-Age=0');
  const denied = await app.inject({ method: 'POST', url: '/api/cards/list', payload: {} });
  assert.equal(denied.statusCode, 401);
  assert.deepEqual(denied.headers['set-cookie'], ['session=; Max-Age=0']);
});

test('auth transport preserves declared errors and masks unknown failures', async (t) => {
  const app = await createApplication(coreAuthEnv);
  t.after(() => app.close());
  const runtime = app.get<AuthRuntime>(AUTH_RUNTIME);
  const handler = t.mock.method(runtime.auth, 'handler', async () => {
    throw new AppError(422, 40200, '可展示的业务错误');
  });
  const declared = await app.inject({ method: 'GET', url: '/api/auth/get-session' });
  assert.equal(declared.statusCode, 422);
  assert.deepEqual(declared.json(), { code: 40200, data: null, err: { message: '可展示的业务错误' } });
  handler.mock.mockImplementation(async () => {
    throw authApiError('BAD_REQUEST', 40200, '验证码无效');
  });
  const authFailure = await app.inject({ method: 'GET', url: '/api/auth/get-session' });
  assert.equal(authFailure.statusCode, 400);
  assert.deepEqual(authFailure.json(), { code: 40200, data: null, err: { message: '验证码无效' } });
  handler.mock.mockImplementation(async () => {
    throw new Error('private database details');
  });
  const unknown = await app.inject({ method: 'GET', url: '/api/auth/get-session' });
  assert.equal(unknown.statusCode, 500);
  assert.deepEqual(unknown.json(), { code: 50000, data: null, err: { message: '登录服务暂时不可用' } });
});
