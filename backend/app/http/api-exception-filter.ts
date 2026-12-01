import { isAPIError } from 'better-auth/api';
import { replaceLibraryAuthError } from '../auth/api-error.ts';
import { logRequestFailure } from './request-log.ts';
import type { RouteMethods } from './route-methods.ts';
import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_CODE, SERVER_UNAVAILABLE_MESSAGE, errorEnvelope } from '../api/error-messages.ts';
import { isAppError } from '../app-error.ts';

const REQUEST_FAILED_MESSAGE = '服务暂时不可用，请稍后重试';
const METHOD_ORDER = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

type FastifyErrorLike = {
  code?: string;
  statusCode?: number;
  message?: string;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  constructor(private readonly routes: RouteMethods = () => undefined) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const reply = http.getResponse<FastifyReply>();
    const request = http.getRequest<FastifyRequest>();
    if (reply.sent) return;
    const path = request.url.split('?')[0] ?? '';
    const methods = this.routes(path);
    if (
      exception instanceof HttpException &&
      exception.getStatus() === 404 &&
      methods &&
      !methods.has(request.method)
    ) {
      reply.header('Allow', METHOD_ORDER.filter((method) => methods.has(method)).join(', '));
      reply.status(405).send(errorEnvelope(API_CODE.BAD_REQUEST, '请求方法不支持'));
      return;
    }
    const failure = httpFailure(exception, path);
    if (failure.status >= 500 && !isAppError(exception)) logFailure(reply, exception);
    reply.status(failure.status).send(failure.envelope);
  }
}

function logFailure(reply: FastifyReply, exception: unknown) {
  const requestId = String(reply.getHeader('x-request-id') ?? '');
  logRequestFailure('api', requestId, exception);
}

export function httpFailure(exception: unknown, url: string) {
  if (isAppError(exception)) {
    return { status: exception.status, envelope: errorEnvelope(exception.code, exception.message) };
  }
  if (isAPIError(exception)) {
    const mapped = replaceLibraryAuthError(exception);
    const code = Number(mapped.body?.code);
    if (Number.isSafeInteger(code) && code > 0 && mapped.body?.message) {
      return { status: mapped.statusCode, envelope: errorEnvelope(code, mapped.body.message) };
    }
  }
  const fastifyError: FastifyErrorLike = exception && typeof exception === 'object' ? exception : {};
  if (fastifyError.code === 'FST_ERR_CTP_BODY_TOO_LARGE' || fastifyError.statusCode === 413) {
    return { status: 413, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求内容过大') };
  }
  if (typeof fastifyError.code === 'string' && fastifyError.code.startsWith('FST_ERR_CTP_')) {
    return { status: 400, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求参数不正确') };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    if (status === 401 || status === 403) {
      return { status, envelope: errorEnvelope(API_CODE.NOT_OPEN, status === 401 ? '请先登录' : '暂无权限') };
    }
    if (status === 404) return { status, envelope: errorEnvelope(API_CODE.SERVER, '接口不存在') };
    if (status === 405) return { status, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求方法不支持') };
    if (status === 413) return { status, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求内容过大') };
    if (status === 400) {
      const response = exception.getResponse();
      const detail: unknown = typeof response === 'string' ? response :
        'message' in response ? response.message : undefined;
      const message: unknown = Array.isArray(detail) ? detail[0] : detail;
      return {
        status,
        envelope: errorEnvelope(API_CODE.BAD_REQUEST,
          typeof message === 'string' && message ? message : '请求参数不正确'),
      };
    }
    if (status === 415) {
      return { status: 400, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求参数不正确') };
    }
  }
  const message =
    url === '/api/auth' || url.startsWith('/api/auth/') ? SERVER_UNAVAILABLE_MESSAGE : REQUEST_FAILED_MESSAGE;
  return { status: 500, envelope: errorEnvelope(API_CODE.SERVER, message) };
}
