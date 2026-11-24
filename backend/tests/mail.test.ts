import assert from 'node:assert/strict';
import { test } from 'node:test';
import { failureMessage } from '../app/api/error-messages.ts';
import { createMailer } from '../app/mail/create-mailer.ts';
import { createSesMailer, type SesSendEmailRequest } from '../app/mail/ses-mailer.ts';

const message = {
  to: 'xin@example.com',
  templateId: 'email-otp' as const,
  variables: { otp: '123456' },
};

const sesEnv = {
  TENCENT_SES_SECRET_ID: 'secret-id',
  TENCENT_SES_SECRET_KEY: 'secret-key',
  TENCENT_SES_REGION: 'ap-hongkong',
  TENCENT_SES_TEMPLATE_ID: '71447',
  MAIL_FROM: '温习社 <noreply@mail.wenxi-club.top>',
};

test('ses mailer sends a triggered template email', async () => {
  const requests: SesSendEmailRequest[] = [];
  const mailer = createSesMailer({
    secretId: sesEnv.TENCENT_SES_SECRET_ID,
    secretKey: sesEnv.TENCENT_SES_SECRET_KEY,
    region: sesEnv.TENCENT_SES_REGION,
    templateId: 71447,
    from: sesEnv.MAIL_FROM,
  }, {
    client: {
      async SendEmail(request) {
        requests.push(request);
        return {};
      },
    },
  });
  await mailer.sendTransactionalEmail(message);
  assert.deepEqual(requests, [{
    FromEmailAddress: sesEnv.MAIL_FROM,
    Destination: ['xin@example.com'],
    Subject: '温习社验证码',
    Template: {
      TemplateID: 71447,
      TemplateData: '{"otp":"123456"}',
    },
    TriggerType: 1,
  }]);
});

test('ses mailer logs the provider code without the otp', async () => {
  const lines: string[] = [];
  const mailer = createSesMailer({
    secretId: sesEnv.TENCENT_SES_SECRET_ID,
    secretKey: sesEnv.TENCENT_SES_SECRET_KEY,
    region: sesEnv.TENCENT_SES_REGION,
    templateId: 71447,
    from: sesEnv.MAIL_FROM,
  }, {
    write: (line) => lines.push(line),
    client: {
      async SendEmail() {
        const error = new Error('otp=123456 leaked');
        Object.assign(error, { code: 'FailedOperation.FrequencyLimit', requestId: 'req-1' });
        throw error;
      },
    },
  });
  await assert.rejects(() => mailer.sendTransactionalEmail(message), { message: 'SES send failed' });
  assert.equal(lines.length, 1);
  assert.match(lines[0] ?? '', /FailedOperation\.FrequencyLimit/);
  assert.match(lines[0] ?? '', /requestId=req-1/);
  assert.equal((lines[0] ?? '').includes('123456'), false);
  assert.equal(failureMessage('OTP_SEND_FAILED'), '验证码发送失败，请稍后重试');
});

test('incomplete SES config fails the send without pretending success', async () => {
  const lines: string[] = [];
  const mailer = createMailer({ TENCENT_SES_SECRET_ID: 'secret-id' }, (line) => lines.push(line));
  await assert.rejects(() => mailer.sendTransactionalEmail(message), { message: 'SES config is incomplete' });
  assert.equal((lines[0] ?? '').includes('123456'), false);
  assert.equal((lines[0] ?? '').includes('secret-id'), false);
});

test('production without SES config fails the send', async () => {
  const mailer = createMailer({ NODE_ENV: 'production' }, () => undefined);
  await assert.rejects(() => mailer.sendTransactionalEmail(message), { message: 'SES is not configured' });
});

test('development without SES config keeps the log mailer', async () => {
  const lines: string[] = [];
  const mailer = createMailer({}, (line) => lines.push(line));
  await mailer.sendTransactionalEmail(message);
  assert.match(lines[0] ?? '', /email-otp/);
  assert.match(lines[0] ?? '', /xin@example.com/);
  assert.match(lines[0] ?? '', /otp=123456/);
});
