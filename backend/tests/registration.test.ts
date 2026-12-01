import { SessionService } from '../app/auth/session.ts';
import { createDatabaseRuntime } from '../app/database/runtime.ts';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { createAuthRuntime } from '../app/auth/create-auth.ts';
import { otpIdentifier } from '../app/auth/email.ts';

test('registration rolls back account failures and serializes concurrent OTP use', async (t) => {
  const email = `atomic-${randomUUID()}@example.com`;
  let otp = '';
  let sent = 0;
  const database = createDatabaseRuntime('postgres://wenxi:wenxi@127.0.0.1:5432/wenxi');
  const runtime = createAuthRuntime(
    {
      databaseUrl: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
      baseURL: 'http://localhost:3000',
      secret: 'local-dev-better-auth-secret-key-32',
      wechatAppId: null,
      wechatAppSecret: null,
    },
    {
      database,
      mailer: {
        async sendTransactionalEmail(message) {
          otp = message.variables.otp;
          sent++;
        },
      },
    },
  );
  t.after(async () => {
    await database.pool.query('DELETE FROM users WHERE email = $1', [email]);
    await database.pool.query('DELETE FROM auth_verifications WHERE identifier = $1', [otpIdentifier(email)]);
    await database.close();
  });
  const request = (path: string, body: object) =>
    runtime.auth.handler(
      new Request(`http://localhost:3000/api/auth${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify(body),
      }),
    );
  await Promise.all([
    request('/email-otp/send-verification-otp', { email }),
    request('/email-otp/send-verification-otp', { email }),
  ]);
  assert.equal(sent, 1);
  const wrongOtp = otp === '000000' ? '000001' : '000000';
  assert.equal(
    (await request('/email/register', { email, password: 'valid-password-123', otp: wrongOtp })).status,
    400,
  );
  const attempts = await database.pool.query<{ value: string }>(
    'SELECT value FROM auth_verifications WHERE identifier = $1',
    [otpIdentifier(email)],
  );
  assert.ok(attempts.rows[0]?.value.endsWith(':1'));
  const context = await runtime.auth.$context;
  const failure = t.mock.method(context.internalAdapter, 'linkAccount', async () => {
    throw new Error('injected account failure');
  });
  const failed = await request('/email/register', { email, password: 'valid-password-123', otp });
  assert.equal(failed.status, 500);
  assert.equal((await database.pool.query('SELECT id FROM users WHERE email = $1', [email])).rowCount, 0);
  assert.equal(
    (
      await database.pool.query('SELECT id FROM auth_verifications WHERE identifier = $1', [
        otpIdentifier(email),
      ])
    ).rowCount,
    1,
  );
  failure.mock.restore();
  const results = await Promise.all([
    request('/email/register', { email, password: 'valid-password-123', otp }),
    request('/email/register', { email, password: 'valid-password-123', otp }),
  ]);
  assert.equal(results.filter((result) => result.status === 200).length, 1);
  const signedIn = results.find((result) => result.status === 200);
  assert.ok(signedIn);
  const cookie = signedIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  assert.ok(cookie);
  const sessions = new SessionService(runtime);
  const user = await sessions.getCurrentUser({ cookie });
  assert.ok(user);
  // Make the existing session due for renewal while keeping it valid.
  await database.pool.query(
    `UPDATE auth_sessions SET expires_at = now() + interval '1 hour',
    updated_at = now() - interval '2 days' WHERE user_id = $1`,
    [user.id],
  );
  let renewedCookies: string[] = [];
  assert.deepEqual(
    await sessions.getCurrentUser({ cookie }, (value) => {
      renewedCookies = value;
    }),
    user,
  );
  assert.ok(renewedCookies.some((value) => value.includes('session_token=')));
  const renewed = await database.pool.query<{ expires_at: Date }>(
    'SELECT expires_at FROM auth_sessions WHERE user_id = $1',
    [user.id],
  );
  assert.ok(renewed.rows[0] && renewed.rows[0].expires_at.getTime() > Date.now() + 6 * 86400000);
  await database.pool.query("UPDATE users SET status = 'disabled' WHERE id = $1", [user.id]);
  assert.equal(await sessions.getCurrentUser({ cookie }), null);
  await database.pool.query("UPDATE users SET status = 'active' WHERE id = $1", [user.id]);
  await database.pool.query('DELETE FROM auth_sessions WHERE user_id = $1', [user.id]);
  assert.equal(await sessions.getCurrentUser({ cookie }), null);

  assert.equal((await database.pool.query('SELECT id FROM users WHERE email = $1', [email])).rowCount, 1);
  assert.equal(
    (
      await database.pool.query('SELECT id FROM auth_verifications WHERE identifier = $1', [
        otpIdentifier(email),
      ])
    ).rowCount,
    0,
  );
});
