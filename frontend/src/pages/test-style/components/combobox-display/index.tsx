import { useState } from 'react';
import { find } from 'lodash-es';
import { Form, WithForm } from '@/components/common/form';
import FormCombobox, { Combobox } from '@/components/common/combobox';
import { Button } from '@/components/common/button';
import styles from '../button-display/button-display.module.css';
import comboboxStyles from './index.module.css';

const categories = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'react', label: 'React22222' },
  { value: 'network', label: '网络与浏览器' },
  { value: 'system', label: '系统设计' },
  { value: 'performance', label: '性能优化' },
  { value: '11111', label: 'test1' },
  { value: '22222', label: 'test2' },
  { value: 'test3', label: 'test3' },
  { value: 'test4', label: 'test4' },
  { value: 'test5', label: 'test5  test5test5 test5test5test5 test5 test5test5 test5test5test5 test5' },
];
const tags = [
  { value: 'frequent', label: '高频' },
  { value: 'basic', label: '基础' },
  { value: 'handwrite', label: '手写题' },
  { value: 'open', label: '开放题' },
  { value: 'practice', label: '实战' },
];

function labelsOf(options: { value: string; label: string }[], values: string[]) {
  return values.map((value) => find(options, { value })?.label ?? value);
}

type ScopeValues = {
  category: string[];
  tags: string[];
};

function ScopeForm({ onRead }: { onRead: (message: string) => void }) {
  return (
    <Form<ScopeValues>
      className={styles.panel}
      actions={<Button type="submit">查看已选</Button>}
      onSubmit={(values) => {
        const category = values.category.length ? labelsOf(categories, values.category).join('、') : '未选';
        const tag = values.tags.length ? labelsOf(tags, values.tags).join('、') : '未选';
        onRead(`分类：${category}；标签：${tag}`);
      }}
    >
      <div className={comboboxStyles.grid}>
        <FormCombobox name="category" label="分类" options={categories} />
        <FormCombobox name="tags" label="标签" options={tags} />
      </div>
    </Form>
  );
}

const ConnectedScopeForm = WithForm(ScopeForm, {
  defaultValues: { category: [], tags: [] },
});

export function ComboboxDisplay() {
  const [feedback, setFeedback] = useState('筛选、选择后提交，查看表单读到的值。');

  return (
    <div className={styles.showcase}>
      <header>
        <p className={styles.eyebrow}>COMPONENTS / COMBOBOX</p>
        <h1>多选框展示</h1>
        <p className={styles.intro}>输入文字筛选，方向键和 Enter 选择，点击已选项上的 × 移除。</p>
      </header>
      <section className={styles.section} aria-labelledby="combobox-states-title">
        <h2 id="combobox-states-title">筛选与已选</h2>
        <div className={styles.panel}>
          <div className={comboboxStyles.grid}>
            <Combobox label="分类" options={categories} defaultValue={['react']} />
            <Combobox label="标签" options={tags} error="请至少选择一个标签" />
          </div>
        </div>
      </section>
      <section className={styles.section} aria-labelledby="combobox-form-title">
        <h2 id="combobox-form-title">表单提交</h2>
        <p>表单保存的是选项 value，页面上显示 label。</p>
        <ConnectedScopeForm onRead={setFeedback} />
      </section>
      <p className={styles.feedback} role="status" aria-live="polite" aria-atomic="true">
        {feedback}
      </p>
    </div>
  );
}
