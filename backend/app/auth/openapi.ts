import { ApiProperty, getSchemaPath, type OpenAPIObject } from '@nestjs/swagger';
import { ErrorResponseDto, SuccessEnvelopeDto, successResponseSchema } from '../api/response-docs.ts';

export class OtpRequestDto {
  @ApiProperty({ type: String, format: 'email' }) email!: string;
}
export class RegisterRequestDto extends OtpRequestDto {
  @ApiProperty({ type: String, minLength: 8, maxLength: 128 }) password!: string;
  @ApiProperty({ type: String, pattern: '^\\d{6}$' }) otp!: string;
}
export class PasswordRequestDto extends OtpRequestDto {
  @ApiProperty({ type: String }) password!: string;
}

export class AuthUserDto {
  @ApiProperty({ type: String }) id!: string;
  @ApiProperty({ type: String }) email!: string;
  @ApiProperty({ type: String }) name!: string;
  @ApiProperty({ type: Boolean }) emailVerified!: boolean;
  @ApiProperty({ type: String, nullable: true }) image!: string | null;
}
export class AuthLoginDto {
  @ApiProperty({ type: String }) token!: string;
  @ApiProperty({ type: AuthUserDto }) user!: AuthUserDto;
}
export class AuthSessionDto {
  @ApiProperty({ type: Object, additionalProperties: true }) session!: object;
  @ApiProperty({ type: AuthUserDto }) user!: AuthUserDto;
}

// These endpoints belong to Better Auth, so Nest cannot discover them.
export function addAuthEndpoints(document: OpenAPIObject) {
  for (const [path, model, summary] of [
    ['/email-otp/send-verification-otp', OtpRequestDto, '发送注册验证码'],
    ['/email/register', RegisterRequestDto, '验证码注册并登录'],
    ['/sign-in/email', PasswordRequestDto, '邮箱密码登录'],
  ] as const) {
    document.paths[`/api/auth${path}`] = {
      post: {
        tags: ['auth'],
        summary,
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: getSchemaPath(model) } } },
        },
        responses: {
          '200': {
            description: '请求成功',
            content: {
              'application/json': {
                schema:
                  path === '/email-otp/send-verification-otp'
                    ? {
                        allOf: [
                          { $ref: getSchemaPath(SuccessEnvelopeDto) },
                          {
                            type: 'object',
                            required: ['data'],
                            properties: { data: { type: 'object', nullable: true, example: null } },
                          },
                        ],
                      }
                    : successResponseSchema(AuthLoginDto),
              },
            },
          },
          ...Object.fromEntries(
            [400, 401, 422, 429, 500, 503].map((status) => [
              String(status),
              {
                description: '认证请求失败',
                content: { 'application/json': { schema: { $ref: getSchemaPath(ErrorResponseDto) } } },
              },
            ]),
          ),
        },
      },
    };
  }
  document.paths['/api/auth/get-session'] = {
    get: {
      tags: ['auth'],
      summary: '读取当前登录会话',
      security: [{ session: [] }],
      responses: {
        '200': {
          description: 'data 为会话或 null',
          content: {
            'application/json': {
              schema: {
                allOf: [
                  { $ref: getSchemaPath(SuccessEnvelopeDto) },
                  {
                    type: 'object',
                    required: ['data'],
                    properties: {
                      data: { allOf: [{ $ref: getSchemaPath(AuthSessionDto) }], nullable: true },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
  };
}
