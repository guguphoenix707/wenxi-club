import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createAuthRuntime } from '../auth/create-auth.ts';
import { hasWeChatAuth, readAuthConfig } from '../config.ts';
import { installErrorBodyRewrite } from './error-response.ts';
import { API_CODE, SERVER_UNAVAILABLE_MESSAGE, errorEnvelope, successEnvelope, type ApiEnvelope } from './error-messages.ts';

function sendJson(
  res: ServerResponse,
  status: number,
  body: ApiEnvelope,
  requestId: string,
  extra?: Record<string, string>,
) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Request-Id', requestId);
  if (extra) {
    for (const [name, value] of Object.entries(extra)) res.setHeader(name, value);
  }
  res.end(JSON.stringify(body));
}

function requestPath(req: IncomingMessage) {
  return req.url?.split('?')[0] ?? '';
}

export function createHandler(env: NodeJS.ProcessEnv = process.env) {
  const authConfig = readAuthConfig(env);
  let authRuntime: ReturnType<typeof createAuthRuntime> | null = null;

  const handler = (req: IncomingMessage, res: ServerResponse) => {
    const requestId = randomUUID();
    const path = requestPath(req);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Request-Id', requestId);

    if (path === '/api/auth' || path.startsWith('/api/auth/')) {
      if (!authConfig) {
        sendJson(res, 503, errorEnvelope(API_CODE.NOT_OPEN, '登录服务未配置'), requestId);
        return;
      }
      if (path === '/api/auth/login-methods') {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          sendJson(res, 405, errorEnvelope(API_CODE.BAD_REQUEST, '请求方法不支持'), requestId, { Allow: 'GET, HEAD' });
          return;
        }
        const methods = { emailPassword: true, wechat: hasWeChatAuth(authConfig) };
        if (req.method === 'HEAD') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end();
          return;
        }
        sendJson(res, 200, successEnvelope(methods), requestId);
        return;
      }
      if (!authRuntime) authRuntime = createAuthRuntime(authConfig);
      installErrorBodyRewrite(res);
      void Promise.resolve(authRuntime.handler(req, res)).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'unknown';
        console.error('Auth request failed:', requestId, message);
        if (!res.headersSent) {
          sendJson(res, 500, errorEnvelope(API_CODE.SERVER, SERVER_UNAVAILABLE_MESSAGE), requestId);
        }
      });
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (path === '/api/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, errorEnvelope(API_CODE.BAD_REQUEST, '请求方法不支持'), requestId, { Allow: 'GET, HEAD' });
        return;
      }
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ status: 'ok', service: 'wenxi-api' }));
      return;
    }
    sendJson(res, 404, errorEnvelope(API_CODE.SERVER, '接口不存在'), requestId);
  };

  return {
    handler,
    close: () => authRuntime?.close() ?? Promise.resolve(),
  };
}
