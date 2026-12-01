import type { OutgoingHttpHeaders } from 'node:http';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_CODE, errorEnvelope } from '../api/error-messages.ts';
import type { AuthConfig } from '../config.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function enforceRequestGate(
  request: FastifyRequest,
  reply: FastifyReply,
  authConfig: AuthConfig | null,
  routes: ReadonlyMap<string, ReadonlySet<string>>,
) {
  const path = request.url.split('?')[0] ?? '';
  if (path === '/api/health') return;
  const known = path === '/api/auth' || path.startsWith('/api/auth/') || routes.has(path);
  if (!known) return;
  if (!authConfig) {
    reject(reply, 503, errorEnvelope(API_CODE.NOT_OPEN, '登录服务未配置'));
    return;
  }
  if (SAFE_METHODS.has(request.method)) return;
  const origin = request.headers.origin;
  if (origin !== undefined && origin !== authConfig.baseURL) {
    reject(reply, 400, errorEnvelope(API_CODE.BAD_REQUEST, '请求来源不正确'));
  }
}

function reject(reply: FastifyReply, status: number, body: ReturnType<typeof errorEnvelope>) {
  const payload = JSON.stringify(body);
  const headers = {
    ...reply.getHeaders(),
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
  } as OutgoingHttpHeaders;
  // 停掉后续钩子和路由处理，改由下面的 reply.raw 把状态码和正文写完。
  reply.hijack();
  reply.raw.writeHead(status, headers);
  reply.raw.end(payload);
}
