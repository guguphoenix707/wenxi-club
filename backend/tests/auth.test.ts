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
  const withoutUnion = mapWeChatProfileToUser({
    nickname: ' 阿信 ',
    headimgurl: 'https://example.com/avatar.png',
    openid: 'openid-1',
  }, 'wx-platform');
  assert.equal(withoutUnion.emailVerified, false);
  assert.equal(withoutUnion.name, '阿信');
  assert.equal(withoutUnion.wechatUnionid, undefined);
  assert.equal(withoutUnion.wechatPlatformId, undefined);

  const withUnion = mapWeChatProfileToUser({
    nickname: '',
    unionid: 'union-1',
    openid: 'openid-1',
  }, 'wx-platform');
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
    err: { msg: '' },
  });
  const post = await fetch(`${base}/api/auth/login-methods`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assert.deepEqual(await post.json(), { code: 40000, data: null, err: { msg: '请求方法不支持' } });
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
  assert.deepEqual(await response.json(), { code: 40000, data: null, err: { msg: '请求来源不正确' } });
});

test('auth routes return AUTH_NOT_CONFIGURED when env is missing', async (t) => {
  const base = await listen(t, {});
  const response = await fetch(`${base}/api/auth/get-session`);
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.deepEqual(body, { code: 40100, data: null, err: { msg: '登录服务未配置' } });
  assert.ok(response.headers.get('x-request-id'));
  const loginMethods = await fetch(`${base}/api/auth/login-methods`, { method: 'POST' });
  assert.equal(loginMethods.status, 503);
  assert.deepEqual(await loginMethods.json(), { code: 40100, data: null, err: { msg: '登录服务未配置' } });
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
});

test('session reader checks the current account status before returning a user', async (t) => {
  const config = readAuthConfig(coreAuthEnv);
  assert.ok(config);
  const runtime = createAuthRuntime(config);
  t.after(() => runtime.close());
  const sessions = new SessionService(runtime);
  let session: { user: { id: string } } | null = { user: { id: 'user-1' } };
  const getSession = t.mock.method(runtime.auth.api, 'getSession', async () => session);
  const query = t.mock.method(runtime.pool, 'query', async () => ({ rows: [{ status: 'active' }] }));
  assert.deepEqual(await sessions.getCurrentUser({ cookie: 'session=test' }), { id: 'user-1' });
  assert.equal(getSession.mock.calls[0]?.arguments[0]?.headers.get('cookie'), 'session=test');
  assert.deepEqual(query.mock.calls[0]?.arguments, ['SELECT status FROM users WHERE id = $1', ['user-1']]);

  query.mock.mockImplementation(async () => ({ rows: [{ status: 'disabled' }] }));
  assert.equal(await sessions.getCurrentUser({}), null);
  query.mock.mockImplementation(async () => ({ rows: [] }));
  assert.equal(await sessions.getCurrentUser({}), null);

  query.mock.mockImplementation(async () => { throw new Error('database unavailable'); });
  await assert.rejects(sessions.getCurrentUser({}), /database unavailable/);

  session = null;
  const calls = query.mock.callCount();
  assert.equal(await sessions.getCurrentUser({ 'x-user-id': 'user-1' }), null);
  assert.equal(query.mock.callCount(), calls);
  assert.equal(await new SessionService(null).getCurrentUser({}), null);
});
