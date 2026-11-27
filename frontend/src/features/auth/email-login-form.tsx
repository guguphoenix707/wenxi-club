import { toLower, trim } from 'lodash-es';
import { useFormContext } from 'react-hook-form';
import { Button } from '@/components/common/button';
import { Form, WithForm } from '@/components/common/form';
import Input from '@/components/common/input';
import PasswordInput from '@/components/common/password-input';
import styles from './email-auth.module.css';

type EmailLoginFormProps = {
  busy?: boolean;
  error?: string;
  onSubmit: (values: { email: string; password: string }) => void | Promise<void>;
};

type LoginFormValues = {
  email: string;
  password: string;
};

function EmailLoginForm({ busy = false, error, onSubmit }: EmailLoginFormProps) {
  const { handleSubmit, setValue } = useFormContext<LoginFormValues>();

  const submit = handleSubmit(async (values) => {
    if (busy) return;
    const email = toLower(trim(values.email));
    setValue('email', email);
    await onSubmit({
      email,
      password: values.password,
    });
  });

  return (
    <>
      <h2 id="login-title">邮箱密码登录</h2>
      <p>欢迎回来，继续把模糊变熟悉</p>
      <Form
        busy={busy}
        error={error}
        onSubmit={submit}
        actions={
          <Button type="submit" size="l" className={styles.submit} disabled={busy}>
            {busy ? '正在处理…' : '登录'}
          </Button>
        }
      >
        <Input
          name="email"
          label="邮箱地址"
          type="email"
          autoComplete="username"
          placeholder="请输入你的邮箱"
          required
          disabled={busy}
        />
        <PasswordInput
          name="password"
          label="密码"
          autoComplete="current-password"
          placeholder="请输入密码"
          required
          disabled={busy}
        />
      </Form>
    </>
  );
}

export default WithForm(EmailLoginForm, {
  defaultValues: {
    email: '',
    password: '',
  },
});
