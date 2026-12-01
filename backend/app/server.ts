import { createApplication } from './http/create-application.ts';
import { readConfig } from './config.ts';

const { host, port } = readConfig();
const app = await createApplication();
try {
  await app.listen({ host, port });
} catch (error) {
  console.error('API server failed:', error instanceof Error ? error.message : error);
  await app.close();
  process.exit(1);
}
console.log(`API listening at http://${host}:${port}`);
let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    // 给连接池和进行中的请求留出退出时间，超时后强制退出。
    setTimeout(() => process.exit(1), 10_000).unref();
    void app.close().then(
      () => process.exit(0),
      (error: unknown) => {
        //TODO 日志
        console.error('API shutdown failed:', error instanceof Error ? error.message : error);
        process.exit(1);
      },
    );
  });
}
