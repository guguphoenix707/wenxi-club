import tencentcloud from 'tencentcloud-sdk-nodejs-ses';
import type { Mailer, TransactionalEmail } from './mailer.ts';

const SesClient = tencentcloud.ses.v20201002.Client;
const REQUEST_TIMEOUT_SECONDS = 10;
const OTP_SUBJECT = '温习社注册验证码';

export type SesMailConfig = {
  secretId: string;
  secretKey: string;
  region: string;
  templateId: number;
  from: string;
};

export type SesSendEmailRequest = {
  FromEmailAddress: string;
  Destination: string[];
  Subject: string;
  Template: {
    TemplateID: number;
    TemplateData: string;
  };
  TriggerType: number;
};

export type SesEmailClient = {
  SendEmail(request: SesSendEmailRequest): Promise<unknown>;
};

export function createTencentSesClient(config: SesMailConfig): SesEmailClient {
  return new SesClient({
    credential: {
      secretId: config.secretId,
      secretKey: config.secretKey,
    },
    region: config.region,
    profile: {
      httpProfile: {
        endpoint: 'ses.tencentcloudapi.com',
        reqTimeout: REQUEST_TIMEOUT_SECONDS,
      },
    },
  });
}

function describeSesError(error: unknown) {
  if (!error || typeof error !== 'object') return 'unknown';
  const record = error as { code?: unknown; requestId?: unknown };
  const code = typeof record.code === 'string' && record.code.length > 0 ? record.code : 'unknown';
  const requestId = typeof record.requestId === 'string' ? record.requestId : '';
  return requestId.length > 0 ? `${code} requestId=${requestId}` : code;
}

export function createSesMailer(
  config: SesMailConfig,
  dependencies: {
    client?: SesEmailClient;
    write?: (line: string) => void;
  } = {},
): Mailer {
  const client = dependencies.client ?? createTencentSesClient(config);
  const write = dependencies.write ?? ((line) => console.error(line));
  return {
    async sendTransactionalEmail(message: TransactionalEmail) {
      try {
        await client.SendEmail({
          FromEmailAddress: config.from,
          Destination: [message.to],
          Subject: OTP_SUBJECT,
          Template: {
            TemplateID: config.templateId,
            TemplateData: JSON.stringify({ otp: message.variables.otp }),
          },
          TriggerType: 1,
        });
      } catch (error) {
        write(`[mail] ${message.templateId} send failed to=${message.to} template=${config.templateId} ${describeSesError(error)}`);
        throw new Error('SES send failed');
      }
    },
  };
}
