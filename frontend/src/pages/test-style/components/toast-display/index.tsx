import { toast } from 'sonner';
import { Button } from '@/components/common/button';
import { PageHeader } from '@/components/common/page-header';
import { Toaster } from '@/components/common/toast';
import styles from './toast-display.module.css';

const toastExamples = [
  ['success', '成功', '题目已保存', '可以在题库里查看这道题。'],
  ['info', '提示', '已切换温习范围', '本轮将使用你选中的分类和标签。'],
  ['warning', '警告', '已跳过重复题目', '有 1 道题已经在题库，其余题目已导入。'],
  ['error', '错误', '导入失败', '请检查 JSON 格式，再重试。'],
] as const;

function demonstrateLoading() {
  toast.promise(new Promise<void>((resolve) => window.setTimeout(resolve, 2000)), {
    loading: '正在整理题目…',
    success: { message: '题目已整理', description: '可以查看结果。' },
    error: '整理失败，请重试。',
  });
}

export function ToastDisplay() {
  return (
    <>
      <PageHeader
        title="Toast 通知"
        bottom="点击预览五种状态。加载示例结束后会在同一条通知里显示结果。"
      />
      <section className={styles.examples} aria-label="Toast 状态示例">
        {toastExamples.map(([type, label, title, description]) => (
          <Button key={type} variant="outline" onClick={() => toast[type](title, { description })}>
            {label} <code>{type}</code>
          </Button>
        ))}
        <Button variant="outline" onClick={demonstrateLoading}>加载中 <code>loading</code></Button>
      </section>
      <Toaster position="top-right" />
    </>
  );
}
