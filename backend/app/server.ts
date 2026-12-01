import { createApplication } from './http/create-application.ts';
import { readConfig } from './config.ts';

const { host, port } = readConfig();
const app = await createApplication();
try {
  await app.listen({ host, port });
} catch (error) {
  console.error('API server failed:', error instanceof Error ? error.message : error);
  process.exit(1);
}
console.log(`API listening at http://${host}:${port}`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    //FIXME 干嘛的
    setTimeout(() => process.exit(1), 10_000).unref();
    void app.close().finally(() => process.exit(0));
  });
}
