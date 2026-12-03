import type { OpenAPIObject } from '@nestjs/swagger';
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


test('Swagger exposes the card request and list response schemas', async (t) => {
  const base = await listen(t, {
    DATABASE_URL: 'postgres://wenxi:wenxi@127.0.0.1:5432/wenxi',
    BETTER_AUTH_SECRET: 'local-dev-better-auth-secret-key-32', BETTER_AUTH_URL: 'http://localhost:3000',
  });
  const response = await fetch(`${base}/api/docs-json`);
  assert.equal(response.status, 200);
  const document = await response.json() as OpenAPIObject;
  const schemas = document.components?.schemas;
  assert.ok(schemas);
  assert.deepEqual(schemas.CardListDataDto && 'required' in schemas.CardListDataDto && schemas.CardListDataDto.required,
    ['items', 'page', 'pageSize', 'total']);
  const envelope = schemas.CardListResponseDto;
  assert.ok(envelope && 'properties' in envelope);
  assert.deepEqual(envelope.properties?.data, { $ref: '#/components/schemas/CardListDataDto' });
  assert.ok(envelope.properties?.code);
  const item = schemas.CardListItemDto;
  assert.ok(item && 'properties' in item);
  assert.ok(item.properties?.nextReviewAt);
  assert.equal(item.properties?.referenceAnswer, undefined);
  assert.ok(document.paths['/api/cards/list']?.post?.requestBody);
  assert.deepEqual(document.paths['/api/cards/list']?.post?.security, [{ session: [] }]);
  assert.ok(document.paths['/api/auth/email/register']?.post?.requestBody);
  assert.ok(schemas.AuthLoginDto);
  assert.ok(document.paths['/api/auth/get-session']?.get);
  for (const path of ['/api/cards/list', '/api/cards']) {
    const responses = document.paths[path]?.post?.responses;
    assert.ok(responses?.['200']);
    assert.ok(responses?.['401']);
    assert.ok(responses?.['422']);
  }
});

test('production does not expose Swagger UI or document endpoints', async (t) => {
  const base = await listen(t, { NODE_ENV: 'production' });
  for (const path of ['/api/docs', '/api/docs-json', '/api/docs-yaml', '/api/docs/swagger-ui-init.js']) {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, 404, path);
  }
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});
