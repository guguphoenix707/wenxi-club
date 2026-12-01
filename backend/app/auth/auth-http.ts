import { httpFailure } from '../http/api-exception-filter.ts';
import { logRequestFailure } from '../http/request-log.ts';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { normalizeApiJson } from '../api/error-response.ts';
import { AUTH_RUNTIME, type InjectedAuthRuntime } from './tokens.ts';

const AUTH_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] as const;

@Injectable()
export class AuthHttp implements OnModuleInit {
  constructor(
    @Inject(HttpAdapterHost) private readonly httpAdapterHost: HttpAdapterHost,
    @Inject(AUTH_RUNTIME) private readonly runtime: InjectedAuthRuntime,
  ) {}

  onModuleInit() {
    const fastify = this.httpAdapterHost.httpAdapter.getInstance() as FastifyInstance;
    const methods = [...AUTH_METHODS];
    fastify.route({
      method: methods,
      url: '/api/auth/*',
      handler: (request, reply) => this.forward(request, reply),
    });
    fastify.route({
      method: methods,
      url: '/api/auth',
      handler: (request, reply) => this.forward(request, reply),
    });
  }

  private async forward(request: FastifyRequest, reply: FastifyReply) {
    if (requestPath(request) === '/api/auth/login-methods') return reply.callNotFound();
    try {
      const runtime = this.runtime;
      if (!runtime) throw new Error('Auth runtime missing');
      const response = await runtime.auth.handler(toWebRequest(request));
      await sendAuthResponse(reply, response);
    } catch (error) {
      const requestId = String(reply.getHeader('x-request-id') ?? '');
      const failure = httpFailure(error, requestPath(request));
      if (failure.status >= 500) logRequestFailure('auth', requestId, error);
      if (!reply.sent) reply.code(failure.status).send(failure.envelope);
    }
  }
}

function requestPath(request: FastifyRequest) {
  return request.url.split('?')[0] ?? '';
}

function firstHeader(value: string | string[] | undefined, fallback: string) {
  if (Array.isArray(value)) return value[0] ?? fallback;
  return value ?? fallback;
}

function toWebRequest(request: FastifyRequest) {
  const protocol = firstHeader(request.headers['x-forwarded-proto'], request.protocol || 'http');
  const host = firstHeader(
    request.headers['x-forwarded-host'],
    firstHeader(request.headers.host, 'localhost:3001'),
  );
  const url = new URL(request.url, `${protocol}://${host}`);
  const headers = fromNodeHeaders(request.headers);
  const method = request.method;
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body =
    hasBody && request.body !== undefined && request.body !== null
      ? typeof request.body === 'string'
        ? request.body
        : JSON.stringify(request.body)
      : undefined;
  if (body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  return new Request(url, { method, headers, body });
}

async function sendAuthResponse(reply: FastifyReply, response: Response) {
  reply.code(response.status);
  const setCookies = response.headers.getSetCookie();
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    void reply.header(key, value);
  });
  if (setCookies.length > 0) void reply.header('set-cookie', setCookies);
  const raw = Buffer.from(await response.arrayBuffer());
  const rewritten = normalizeApiJson(response.status, raw.toString('utf8'));
  if (rewritten !== null) reply.removeHeader('content-length');
  return reply.send(rewritten === null ? raw : Buffer.from(rewritten));
}
