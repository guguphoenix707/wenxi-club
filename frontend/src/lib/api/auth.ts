import { requestJson } from './client';

export type LoginMethods = {
  emailPassword: boolean;
  wechat: boolean;
};

export type BrowserSession = {
  user?: unknown;
} | null;

export function getBrowserSession() {
  return requestJson<BrowserSession>('/api/auth/get-session', { method: 'GET' });
}

export function getLoginMethods() {
  return requestJson<LoginMethods>('/api/auth/login-methods', { method: 'GET' });
}

export function sendEmailOtp(email: string) {
  return requestJson('/api/auth/email-otp/send-verification-otp', {
    body: { email, type: 'email-verification' },
  });
}

export function registerWithEmail(input: { email: string; password: string; otp: string }) {
  return requestJson('/api/auth/email/register', { body: input });
}

export function signInWithEmail(input: { email: string; password: string }) {
  return requestJson('/api/auth/sign-in/email', {
    body: { ...input, rememberMe: true },
  });
}

export function startWeChatSignIn() {
  return requestJson<{ url: string }>('/api/auth/sign-in/social', {
    body: {
      provider: 'wechat',
      callbackURL: '/',
      errorCallbackURL: '/login',
      disableRedirect: true,
    },
  }).then((data) => data.url);
}
