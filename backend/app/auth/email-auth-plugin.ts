import { createAuthEndpoint, formCsrfMiddleware, isAPIError } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type { BetterAuthPlugin } from 'better-auth';
import * as z from 'zod';
import { API_CODE } from '../api/error-messages.ts';
import type { Mailer } from '../mail/index.ts';
import { authApiError, replaceLibraryAuthError } from './api-error.ts';
import {
  OTP_EXPIRES_IN_SECONDS,
  OTP_LENGTH,
  OTP_RESEND_INTERVAL_SECONDS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  createdAtFromVerification,
  generateOtp,
  hashOtp,
  isValidEmail,
  nicknameFromEmail,
  otpIdentifier,
  shouldSkipSendingOtp,
  verifyAndConsumeOtp,
} from './email.ts';

const sendBodySchema = z.object({
  email: z.string(),
  type: z.enum(['email-verification', 'sign-in', 'forget-password', 'change-email']).optional(),
});

const registerBodySchema = z.object({
  email: z.string(),
  password: z.string(),
  otp: z.string(),
});


export function createEmailAuthPlugin(options: {
  mailer: Mailer;
}): BetterAuthPlugin {
  return {
    id: 'wenxi-email-otp',
    endpoints: {
      sendVerificationOTP: createAuthEndpoint('/email-otp/send-verification-otp', {
        method: 'POST',
        body: sendBodySchema,
        use: [formCsrfMiddleware],
      }, async (ctx) => {
        const email = ctx.body.email.trim().toLowerCase();
        if (!isValidEmail(email)) throw authApiError('BAD_REQUEST', API_CODE.BUSINESS_RULE, '请输入有效邮箱');
        if (ctx.body.type && ctx.body.type !== 'email-verification') {
          throw authApiError('BAD_REQUEST', API_CODE.BAD_REQUEST, '不支持该验证码类型');
        }
        const identifier = otpIdentifier(email);
        const found = await ctx.context.internalAdapter.findUserByEmail(email);
        const existing = await ctx.context.internalAdapter.findVerificationValue(identifier);
        const lastCreatedAt = existing ? createdAtFromVerification({
          value: existing.value,
          expiresAt: existing.expiresAt,
          createdAt: existing.createdAt,
        }) : null;
        if (shouldSkipSendingOtp({
          userVerified: Boolean(found?.user.emailVerified),
          lastCreatedAt,
        })) {
          return ctx.json(null);
        }
        const otp = generateOtp();
        const stored = `${await hashOtp(otp)}:0`;
        await ctx.context.internalAdapter.deleteVerificationByIdentifier(identifier);
        await ctx.context.internalAdapter.createVerificationValue({
          identifier,
          value: stored,
          expiresAt: new Date(Date.now() + OTP_EXPIRES_IN_SECONDS * 1000),
        });
        try {
          await options.mailer.sendTransactionalEmail({
            to: email,
            templateId: 'email-otp',
            variables: { otp },
          });
        } catch {
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(identifier);
          throw authApiError('INTERNAL_SERVER_ERROR', API_CODE.SERVER, '验证码发送失败，请稍后重试');
        }
        return ctx.json(null);
      }),
      registerEmail: createAuthEndpoint('/email/register', {
        method: 'POST',
        body: registerBodySchema,
        requireHeaders: true,
        use: [formCsrfMiddleware],
      }, async (ctx) => {
        const email = ctx.body.email.trim().toLowerCase();
        const password = ctx.body.password;
        const otp = ctx.body.otp.trim();
        if (!isValidEmail(email)) throw authApiError('BAD_REQUEST', API_CODE.BUSINESS_RULE, '请输入有效邮箱');
        if (password.length < PASSWORD_MIN_LENGTH) {
          throw authApiError('BAD_REQUEST', API_CODE.BUSINESS_RULE, `密码至少 ${PASSWORD_MIN_LENGTH} 位`);
        }
        if (password.length > PASSWORD_MAX_LENGTH) throw authApiError('BAD_REQUEST', API_CODE.BUSINESS_RULE, '密码过长');
        if (!new RegExp(`^\\d{${OTP_LENGTH}}$`).test(otp)) {
          throw authApiError('BAD_REQUEST', API_CODE.BUSINESS_RULE, '验证码不正确或已过期');
        }
        const found = await ctx.context.internalAdapter.findUserByEmail(email);
        if (found?.user.emailVerified) {
          throw authApiError('UNPROCESSABLE_ENTITY', API_CODE.BUSINESS_RULE, '该邮箱已注册，请切换到密码登录。');
        }
        const otpResult = await verifyAndConsumeOtp(ctx.context.internalAdapter, email, otp);
        if (otpResult === 'too-many') {
          throw authApiError('FORBIDDEN', API_CODE.BUSINESS_RULE, '验证码尝试次数过多，请重新获取');
        }
        if (otpResult !== 'ok') throw authApiError('BAD_REQUEST', API_CODE.BUSINESS_RULE, '验证码不正确或已过期');
        const hash = await ctx.context.password.hash(password);
        let user = found?.user;
        if (!user) {
          user = await ctx.context.internalAdapter.createUser({
            email,
            name: nicknameFromEmail(email),
            emailVerified: true,
          }, { method: 'email-password' });
          if (!user) throw authApiError('UNPROCESSABLE_ENTITY', API_CODE.SERVER, '无法创建账号');
          await ctx.context.internalAdapter.linkAccount({
            userId: user.id,
            providerId: 'credential',
            accountId: user.id,
            password: hash,
          });
        } else {
          await ctx.context.internalAdapter.updateUser(user.id, { emailVerified: true });
          const credential = await ctx.context.internalAdapter.findCredentialAccount(user.id);
          if (credential) await ctx.context.internalAdapter.updatePassword(user.id, hash);
          else {
            await ctx.context.internalAdapter.createAccount({
              userId: user.id,
              providerId: 'credential',
              accountId: user.id,
              password: hash,
            });
          }
          user = {
            ...user,
            emailVerified: true,
          };
        }
        const session = await ctx.context.internalAdapter.createSession(user.id);
        if (!session) throw authApiError('UNAUTHORIZED', API_CODE.SERVER, '无法创建登录状态');
        await setSessionCookie(ctx, { session, user });
        return ctx.json({
          token: session.token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            emailVerified: user.emailVerified,
            image: user.image ?? null,
          },
        });
      }),
    },
    hooks: {
      after: [{
        matcher() {
          return true;
        },
        handler: async (input) => {
          const returned = (input as { context?: { returned?: unknown } }).context?.returned;
          if (!isAPIError(returned)) return;
          const next = replaceLibraryAuthError(returned);
          if (next !== returned) throw next;
        },
      }],
    },
    rateLimit: [{
      pathMatcher(path) {
        return path === '/email-otp/send-verification-otp';
      },
      window: OTP_RESEND_INTERVAL_SECONDS,
      max: 3,
    }],
  };
}
