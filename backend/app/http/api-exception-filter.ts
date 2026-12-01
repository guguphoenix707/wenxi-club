import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { API_CODE, SERVER_UNAVAILABLE_MESSAGE, errorEnvelope } from '../api/error-messages.ts';
import { isAppError } from '../app-error.ts';

const CARD_SAVE_FAILED_MESSAGE = '题目保存失败，请稍后重试';

type FastifyErrorLike = {
  code?: string;
  statusCode?: number;
  message?: string;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const reply = http.getResponse<FastifyReply>();
    const request = http.getRequest<FastifyRequest>();
    if (reply.sent) return;
    const failure = httpFailure(exception, request.url ?? '');
    if (failure.status >= 500 && !isAppError(exception)) logFailure(reply, exception);
    reply.status(failure.status).send(failure.envelope);
  }
}

export function httpFailure(exception: unknown, url: string) {
  return describeFailure(exception, url);
}

function logFailure(reply: FastifyReply, exception: unknown) {
  const requestId = String(reply.getHeader('x-request-id') ?? '');
  const message = exception instanceof Error ? exception.message : 'unknown';
  //FIXME 监控
  console.error('Request failed:', requestId, message);
}

function describeFailure(exception: unknown, url: string) {
  if (isAppError(exception)) {
    return { status: exception.status, envelope: errorEnvelope(exception.code, exception.message) };
  }
  const fastifyError = exception as FastifyErrorLike;
  if (fastifyError.code === 'FST_ERR_CTP_BODY_TOO_LARGE' || fastifyError.statusCode === 413) {
    return { status: 413, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求内容过大') };
  }
  if (typeof fastifyError.code === 'string' && fastifyError.code.startsWith('FST_ERR_CTP_')) {
    return { status: 400, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求参数不正确') };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    if (status === 404) return { status, envelope: errorEnvelope(API_CODE.SERVER, '接口不存在') };
    if (status === 405) return { status, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求方法不支持') };
    if (status === 413) return { status, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求内容过大') };
    if (status === 400 || status === 415) {
      return { status: 400, envelope: errorEnvelope(API_CODE.BAD_REQUEST, '请求参数不正确') };
    }
  }
  const message = url.startsWith('/api/auth') ? SERVER_UNAVAILABLE_MESSAGE : CARD_SAVE_FAILED_MESSAGE;
  return { status: 500, envelope: errorEnvelope(API_CODE.SERVER, message) };
}
