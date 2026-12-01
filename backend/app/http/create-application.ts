import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { ApiExceptionFilter } from './api-exception-filter.ts';
import { AppModule } from '../app-module.ts';
import type { AuthConfig } from '../config.ts';
import { enforceRequestGate } from './request-gate.ts';
import { AUTH_CONFIG, type ApplicationDependencies } from './tokens.ts';

const JSON_BODY_LIMIT = 32 * 1024;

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
  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    return enforceRequestGate(request, reply, authConfig, allowed);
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
  app.useGlobalFilters(new ApiExceptionFilter(allowed));
  await app.init();
  return app;
}
