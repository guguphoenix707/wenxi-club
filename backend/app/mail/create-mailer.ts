import { createLogMailer, type Mailer, type TransactionalEmail } from './mailer.ts';
import { createSesMailer, type SesMailConfig } from './ses-mailer.ts';

const SES_ENV_NAMES = [
  'TENCENT_SES_SECRET_ID',
  'TENCENT_SES_SECRET_KEY',
  'TENCENT_SES_REGION',
  'TENCENT_SES_TEMPLATE_ID',
  'MAIL_FROM',
] as const;

function readEnv(env: Record<string, string | undefined>, name: typeof SES_ENV_NAMES[number]) {
  const value = env[name];
  return typeof value === 'string' ? value.trim() : '';
}

export function readSesMailConfig(env: Record<string, string | undefined>): SesMailConfig | null {
  const secretId = readEnv(env, 'TENCENT_SES_SECRET_ID');
  const secretKey = readEnv(env, 'TENCENT_SES_SECRET_KEY');
  const region = readEnv(env, 'TENCENT_SES_REGION');
  const templateRaw = readEnv(env, 'TENCENT_SES_TEMPLATE_ID');
  const from = readEnv(env, 'MAIL_FROM');
  const filled = [secretId, secretKey, region, templateRaw, from].filter((item) => item.length > 0);
  if (filled.length === 0) return null;
  if (filled.length !== SES_ENV_NAMES.length) throw new Error('SES config is incomplete');
  //TODO 这个掉接口就知道
  if (!/^[1-9]\d*$/.test(templateRaw)) throw new Error('SES template id is invalid');
  return {
    secretId,
    secretKey,
    region,
    templateId: Number(templateRaw),
    from,
  };
}

function failingMailer(reason: string, write: (line: string) => void): Mailer {
  return {
    async sendTransactionalEmail(message: TransactionalEmail) {
      write(`[mail] ${message.templateId} send failed to=${message.to} ${reason}`);
      throw new Error(reason);
    },
  };
}

export function createMailer(
  env: Record<string, string | undefined> = process.env,
  write?: (line: string) => void,
): Mailer {
  const report = write ?? ((line) => console.error(line));
  try {
    const config = readSesMailConfig(env);
    if (config) return createSesMailer(config, { write: report });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'SES config is invalid';
    return failingMailer(reason, report);
  }
  if (env.NODE_ENV === 'production') return failingMailer('SES is not configured', report);
  return createLogMailer(write, { includeOtp: true });
}
