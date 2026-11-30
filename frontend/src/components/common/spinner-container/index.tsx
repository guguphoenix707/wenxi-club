import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Spinner } from '@/components/common/spinner';
import styles from './spinner-container.module.css';

type SpinnerContainerProps = {
  children: ReactNode;
  loading: boolean;
  label?: string;
  className?: string;
};

export function SpinnerContainer({ children, loading, label = '加载中…', className }: SpinnerContainerProps) {
  return (
    <div className={cn(styles['bread-spinner-container'], className)}>
      <div inert={loading} aria-busy={loading || undefined}>
        {children}
      </div>
      <div role="status" className={loading ? styles['bread-spinner-container-overlay'] : undefined}>
        {loading && (
          <span className={styles['bread-spinner-container-indicator']}>
            <Spinner className={styles['bread-spinner-container-icon']} size={20} aria-hidden="true" />
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
