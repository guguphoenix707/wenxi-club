import { useState } from 'react';
import { trim, uniq } from 'lodash-es';
import type { SubmitEvent } from 'react';
import Card from '@/components/common/card';
import { ThemeBox } from '@/components/common/theme-box';
import { Button } from '@/components/common/button';
import { Form } from '@/components/common/form';
import { Input } from '@/components/common/input';
import { Textarea } from '@/components/common/textarea';
import styles from './index.module.css';

const SAVE_PENDING_MESSAGE = '保存接口尚未接入，这份内容先留在表单里。';

function tagList(value: string) {
  return uniq(value.split(/[,，]/).map((tag) => trim(tag)).filter(Boolean));
}

const AddSingleForm = () => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [notice, setNotice] = useState('');
  const ready = Boolean(trim(question));

  /* value sync */ 
  const changeQuestion = (value: string) => {
    setQuestion(value);
    setNotice('');
  };

  const changeAnswer = (value: string) => {
    setAnswer(value);
    setNotice('');
  };

  const changeCategory = (value: string) => {
    setCategory(value);
    setNotice('');
  };

  const changeTags = (value: string) => {
    setTags(value);
    setNotice('');
  };

    /* value sync end */ 

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = trim(question);
    if (!body) return;
    setQuestion(body);
    setAnswer(trim(answer.replaceAll('\\n', '\n')));
    setCategory(trim(category));
    setTags(tagList(tags).join(', '));
    setNotice(SAVE_PENDING_MESSAGE);
  };

  return (
    <Card
      className={styles.card}
      titleLeft={<ThemeBox className={styles.icon} theme="coral">＋</ThemeBox>}
      title="单题录入"
      description="点击添加后，当前全部内容会保存为一道题"
    >
      <Form className={styles.form} onSubmit={handleSubmit}>
        <Textarea
          label={<>题目内容 <b className={styles.required}>必填</b></>}
          name="body"
          value={question}
          onChange={(event) => changeQuestion(event.target.value)}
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
            label={<>参考答案 <em className={styles.optional}>可选</em></>}
            name="referenceAnswer"
            value={answer}
            onChange={(event) => changeAnswer(event.target.value)}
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
            value={category}
            onChange={(event) => changeCategory(event.target.value)}
            placeholder="例如：JavaScript"
            autoComplete="off"
          />
          <Input
            label="标签"
            name="tags"
            value={tags}
            onChange={(event) => changeTags(event.target.value)}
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
  );
};

export default AddSingleForm;
