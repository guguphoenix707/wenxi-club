import {
  createParamDecorator,
  BadRequestException,
  ValidationPipe,
  type ArgumentMetadata,
  type ExecutionContext,
  type PipeTransform,
  type Type,
} from '@nestjs/common';

export const validationOptions = {
  transform: true,
  whitelist: true,
  transformOptions: { enableImplicitConversion: false },
};

// Carry the DTO explicitly: tsx does not emit parameter type metadata.
export const ValidatedBody = createParamDecorator(
  (_: Type<object>, context: ExecutionContext): unknown =>
    context.switchToHttp().getRequest<{ body: unknown }>().body,
);

export class RequestValidationPipe implements PipeTransform {
  async transform(value: unknown, metadata: ArgumentMetadata) {
    const dto: unknown = metadata.data;
    if (metadata.type !== 'custom' || typeof dto !== 'function') return value;
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new BadRequestException('请求参数不正确');
    const metatype = dto as Type<object>;
    return new ValidationPipe({ ...validationOptions, expectedType: metatype }).transform(value, {
      type: 'body',
      metatype,
    });
  }
}
