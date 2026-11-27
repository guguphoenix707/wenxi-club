import { useEffect, useState } from 'react';
import { trim, uniq } from 'lodash-es';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import Card from '@/components/common/card';
import { ThemeBox } from '@/components/common/theme-box';
import { Button } from '@/components/common/button';
import { Form } from '@/components/common/form';
import Input from '@/components/common/input';
import Textarea from '@/components/common/textarea';
import styles from './index.module.css';

const SAVE_PENDING_MESSAGE = '保存接口尚未接入，这份内容先留在表单里。';

type QuestionFormValues = {
  body: string;
  referenceAnswer: string;
  category: string;
  tags: string;
};

function tagList(value: string) {
  return uniq(value.split(/[,，]/).map((tag) => trim(tag)).filter(Boolean));
}

const AddSingleForm = () => {
  const [notice, setNotice] = useState('');
  const form = useForm<QuestionFormValues>({
    defaultValues: {
      body: '',
      referenceAnswer: '',
      category: '',
      tags: '',
    },
  });
  const { control, subscribe, handleSubmit, setValue } = form;
  const body = useWatch({ control, name: 'body' });
  const ready = Boolean(trim(body));

  useEffect(() => subscribe({
    formState: { values: true },
    callback: ({ type }) => {
      if (type === 'change') setNotice('');
    },
  }), [subscribe]);

  const submit = handleSubmit((values) => {
    const nextBody = trim(values.body);
    if (!nextBody) return;
    setValue('body', nextBody);
    setValue('referenceAnswer', trim(values.referenceAnswer.replaceAll('\\n', '\n')));
    setValue('category', trim(values.category));
    setValue('tags', tagList(values.tags).join(', '));
    setNotice(SAVE_PENDING_MESSAGE);
  });

  return (
    <FormProvider {...form}>
      <Card
        className={styles.card}
        titleLeft={<ThemeBox className="size-8 text-lg" theme="lightcoral">＋</ThemeBox>}
        title="单题录入"
        description="点击添加后，当前全部内容会保存为一道题"
      >
        <Form className={styles.form} onSubmit={submit}>
          <Textarea
            label="题目内容"
            name="body"
            placeholder={'例如：请结合项目经历说明，\n你是如何定位并解决一次线上性能问题的？'}
            required
            hint={<>
              <span className={styles.tip}>TIP</span>
              题目可以换行，整块内容不会被拆成多道题。
            </>}
          />
          <div className={styles.answerField}>
            <Textarea
              className={styles.answer}
              label="参考答案"
              required={false}
              name="referenceAnswer"
              placeholder={'答案支持直接换行。\n也支持输入文字 \\n，保存时会转换为换行。'}
              hint={<>
                <span className={styles.tip}>TIP</span>
                答案的段落和换行会在温习页完整保留。
              </>}
            />
          </div>
          <div className={styles.fields}>
            <Input
              label="分类"
              name="category"
              placeholder="例如：JavaScript"
              autoComplete="off"
            />
            <Input
              label="标签"
              name="tags"
              placeholder="例如：高频, 基础"
              autoComplete="off"
            />
          </div>
          <div className={styles.footer}>
            <p className={styles.note}>{notice || (ready ? '本次将添加 1 道题' : '填写题目后即可添加')}</p>
            <Button type="submit" disabled={!ready}>添加到题库 →</Button>
          </div>
        </Form>
      </Card>
    </FormProvider>
  );
};

export default AddSingleForm;
