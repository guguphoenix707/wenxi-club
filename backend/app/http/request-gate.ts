import type { RouteMethods } from './route-methods.ts';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_CODE, errorEnvelope } from '../api/error-messages.ts';
import type { AuthConfig } from '../config.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function enforceRequestGate(
  request: FastifyRequest,
  reply: FastifyReply,
  authConfig: AuthConfig | null,
  routes: RouteMethods,
) {
  const path = request.url.split('?')[0] ?? '';
  if (path === '/api/health') return;
  const known = path === '/api/auth' || path.startsWith('/api/auth/') || Boolean(routes(path));
  if (!known) return;
  if (!authConfig) {
    return reply.code(503).send(errorEnvelope(API_CODE.NOT_OPEN, '登录服务未配置'));
  }
  if (SAFE_METHODS.has(request.method)) return;
  const origin = request.headers.origin;
  if (origin !== undefined && origin !== authConfig.baseURL) {
    return reply.code(400).send(errorEnvelope(API_CODE.BAD_REQUEST, '请求来源不正确'));
  }
}
