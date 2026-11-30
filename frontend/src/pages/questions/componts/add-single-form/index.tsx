import { useMutation } from '@tanstack/react-query';
import { trim, uniq } from 'lodash-es';
import { useFormContext } from 'react-hook-form';
import Card from '@/components/common/card';
import { ThemeBox } from '@/components/common/theme-box';
import { Button } from '@/components/common/button';
import { Form, WithForm } from '@/components/common/form';
import Input from '@/components/common/input';
import Textarea from '@/components/common/textarea';
import { SpinnerContainer } from '@/components/common/spinner-container';
import { createCard } from '@/lib/api/cards';
import styles from './index.module.css';
import { successToast } from '@/components/common/toast/util';

const SAVED_MESSAGE = '已添加 1 道题';

type QuestionFormValues = {
  title: string;
  referenceAnswer: string;
  category: string;
  tags: string;
};

function tagList(value: string) {
  return uniq(value.split(/[,，]/).map((tag) => trim(tag)).filter(Boolean));
}

const AddSingleForm = () => {
  const { reset, setValue } = useFormContext<QuestionFormValues>();
  const { mutate, isPending } = useMutation({
    mutationFn: createCard,
    onSuccess: () => {
      successToast(SAVED_MESSAGE);
      reset();
    },
  });

  const submit = (values: QuestionFormValues) => {
    if (!values.title) return;
    const referenceAnswer = trim(values.referenceAnswer.replaceAll('\\n', '\n'));
    const tags = tagList(values.tags);
    setValue('referenceAnswer', referenceAnswer);
    setValue('category', values.category);
    setValue('tags', tags.join(', '));
    mutate({
      title: values.title,
      body: '',
      referenceAnswer,
      category: values.category,
      tags,
    });
  };

  return (
    <Card
      className={styles.card}
      titleLeft={<ThemeBox className="size-8 text-lg" theme="lightcoral">＋</ThemeBox>}
      title="单题录入"
      description="点击添加后，当前全部内容会保存为一道题"
    >
      <SpinnerContainer loading={isPending} label="正在添加…">
        <Form<QuestionFormValues> className={styles.form} onSubmit={submit}>
          <Textarea
            label="题目内容"
            name="title"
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
            <Button type="submit">添加到题库 →</Button>
          </div>
        </Form>
      </SpinnerContainer>
    </Card>
  );
};

export default WithForm(AddSingleForm, {
  defaultValues: {
    title: '',
    referenceAnswer: '',
    category: '',
    tags: '',
  },
});
