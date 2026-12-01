import assert from 'node:assert/strict';
import { createApplication } from '../app/http/create-application.ts';
import type { ApplicationDependencies } from '../app/http/tokens.ts';

export async function listen(
  t: { after: (fn: () => Promise<void> | void) => void },
  env: NodeJS.ProcessEnv,
  dependencies?: ApplicationDependencies,
) {
  const app = await createApplication(env, dependencies);
  await app.listen({ port: 0, host: '127.0.0.1' });
  t.after(() => app.close());
  const address = app.getHttpServer().address();
  assert.ok(address && typeof address !== 'string');
  return `http://127.0.0.1:${address.port}`;
}
