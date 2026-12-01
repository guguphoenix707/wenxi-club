import type { IncomingHttpHeaders } from 'node:http';
import type { createAuthRuntime } from './create-auth.ts';
export const AUTH_CONFIG = Symbol('AUTH_CONFIG');
export const AUTH_RUNTIME = Symbol('AUTH_RUNTIME');
export type AuthRuntime = ReturnType<typeof createAuthRuntime>;
export type InjectedAuthRuntime = AuthRuntime | null;
export type ReadUserId = (headers: IncomingHttpHeaders) => Promise<string | null>;
