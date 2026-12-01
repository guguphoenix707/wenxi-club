import assert from 'node:assert/strict';
import { test } from 'node:test';
import Fastify from 'fastify';
import { createRouteMethods } from '../app/http/route-methods.ts';

test('route methods use Fastify matching for parameters and wildcards', async () => {
  const app = Fastify();
  app.get('/cards/:id', async () => ({}));
  app.post('/files/*', async () => ({}));
  try {
    await app.ready();
    const resolve = createRouteMethods(app, new Map());
    assert.ok(resolve('/cards/123')?.has('GET'));
    assert.equal(resolve('/cards/123')?.has('POST'), false);
    assert.ok(resolve('/files/a/b')?.has('POST'));
    assert.equal(resolve('/missing'), undefined);
  } finally { await app.close(); }
});
