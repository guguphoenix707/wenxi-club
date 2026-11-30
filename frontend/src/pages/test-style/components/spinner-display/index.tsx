import { useEffect, useState, type FormEvent } from 'react';
import { cn } from 'cn';
import { Button } from '@/components/common/button';
import { Input } from '@/components/common/input';
import { PageHeader } from '@/components/common/page-header';
import { Spinner } from '@/components/common/spinner';
import { SpinnerContainer } from '@/components/common/spinner-container';
import styles from './spinner-display.module.css';

function useLoadingPreview(duration: number) {
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');

  useEffect(() => {
    if (state !== 'saving') return;
    const timer = window.setTimeout(() => setState('saved'), duration);
    return () => window.clearTimeout(timer);
  }, [state, duration]);

  return { state, start: () => setState('saving') };
}

export function SpinnerDisplay() {
  const buttonPreview = useLoadingPreview(1800);
  const overlayPreview = useLoadingPreview(2200);
  const buttonLoading = buttonPreview.state === 'saving';

  function previewOverlaySave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    overlayPreview.start();
  }

  return (
    <>
      <PageHeader title="Spinner 加载指示器" />
      <section className={cn(styles.panel, styles.examples)} aria-label="Spinner 示例">
        <div className={styles.example}>
          <span className={styles.tile}><Spinner size={24} aria-hidden="true" /></span>
          <div>
            <strong>独立加载</strong>
            <p role="status">正在准备温习…</p>
          </div>
        </div>
        <div className={styles.example}>
          <div>
            <strong>按钮内加载</strong>
            <p role="status">{buttonPreview.state === 'saved' ? '保存演示完成' : '模拟提交题目'}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            className={styles.previewButton}
            disabled={buttonLoading}
            aria-busy={buttonLoading}
            onClick={buttonPreview.start}
          >
            {buttonLoading && <Spinner aria-hidden="true" />}
            {buttonLoading ? '正在保存…' : buttonPreview.state === 'saved' ? '再次预览' : '预览保存'}
          </Button>
        </div>
      </section>
      <section className={styles.overlayDemo} aria-labelledby="spinner-overlay-title">
        <h2 id="spinner-overlay-title">区域遮罩</h2>
        <SpinnerContainer
          loading={overlayPreview.state === 'saving'}
          label="正在保存题目…"
          className={styles.panel}
        >
          <form className={styles.form} aria-labelledby="spinner-overlay-title" onSubmit={previewOverlaySave}>
            <Input label="题目内容" name="question" defaultValue="解释浏览器的事件循环" required />
            <Button className={styles.submitButton} type="submit">保存题目</Button>
            <p role="status">{overlayPreview.state === 'saved' ? '模拟保存完成，可继续编辑。' : '点击保存，体验提交时的区域遮罩。'}</p>
          </form>
        </SpinnerContainer>
      </section>
    </>
  );
}
