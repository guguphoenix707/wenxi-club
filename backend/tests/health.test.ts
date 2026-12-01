import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../app/config.ts';
import { listen } from './http.ts';

test('HTTP health, HEAD, unsupported methods and missing routes', async (t) => {
  const base = await listen(t, {});
  const response = await fetch(`${base}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok', service: 'wenxi-api' });
  assert.ok(response.headers.get('x-request-id'));
  const head = await fetch(`${base}/api/health`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const post = await fetch(`${base}/api/health`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  const missing = await fetch(`${base}/api/missing`);
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { code: 50000, data: null, err: { message: '接口不存在' } });
  assert.ok(missing.headers.get('x-request-id'));
});
test('invalid ports fail at startup', () => {
  for (const PORT of ['', 'abc', '0', '65536', '1.5']) assert.throws(() => readConfig({ PORT }));
  assert.equal(readConfig({}).port, 3001);
});
