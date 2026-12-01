import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { FastifyReply, FastifyRequest, HookHandlerDoneFunction } from 'fastify';
import { randomUUID } from 'node:crypto';
import { API_CODE, errorEnvelope } from '../api/error-messages.ts';
import { AppModule } from '../app-module.ts';
import type { AuthConfig } from '../config.ts';
import { enforceRequestGate } from './request-gate.ts';
import { AUTH_CONFIG, type ApplicationDependencies } from './tokens.ts';

const JSON_BODY_LIMIT = 32 * 1024;
const METHOD_ORDER = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];

export async function createApplication(
  env: NodeJS.ProcessEnv = process.env,
  dependencies: ApplicationDependencies = {},
) {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(env, dependencies),
    new FastifyAdapter({ bodyLimit: JSON_BODY_LIMIT }),
    { logger: false },
  );
  app.setGlobalPrefix('api');
  const authConfig = app.get<AuthConfig | null>(AUTH_CONFIG);
  const fastify = app.getHttpAdapter().getInstance();
  const allowed = new Map<string, Set<string>>();
  fastify.addHook('onRequest', async (_request: FastifyRequest, reply: FastifyReply) => {
    reply.header('X-Request-Id', randomUUID());
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
  });
  fastify.addHook('onRequest', (request: FastifyRequest, reply: FastifyReply, done: HookHandlerDoneFunction) => {
    enforceRequestGate(request, reply, authConfig, allowed);
    done();
  });
  fastify.addHook('onRoute', (route: { url: string | string[]; method: string | string[] }) => {
    const urls = Array.isArray(route.url) ? route.url : [route.url];
    const methods = (Array.isArray(route.method) ? route.method : [route.method]).map((method) => method.toUpperCase());
    for (const url of urls) {
      const current = allowed.get(url) ?? new Set<string>();
      for (const method of methods) current.add(method);
      allowed.set(url, current);
    }
  });
  const httpAdapter = app.getHttpAdapter();
  if (!httpAdapter.setNotFoundHandler) throw new Error('HTTP adapter has no not-found handler');
  // Fastify accepts one not-found handler. Nest installs its own during init, so replace that call.
  const installNotFound = httpAdapter.setNotFoundHandler.bind(httpAdapter);
  httpAdapter.setNotFoundHandler = () => {
    installNotFound((request: FastifyRequest, reply: FastifyReply) => {
      const path = request.url.split('?')[0] ?? '';
      const methods = allowed.get(path);
      if (methods && !methods.has(request.method)) {
        reply.header('Allow', allowHeader(methods));
        reply.code(405).send(errorEnvelope(API_CODE.BAD_REQUEST, '请求方法不支持'));
        return;
      }
      reply.code(404).send(errorEnvelope(API_CODE.SERVER, '接口不存在'));
    });
  };
  await app.init();
  return app;
}

function allowHeader(methods: Set<string>) {
  return METHOD_ORDER.filter((method) => methods.has(method)).join(', ');
}
