import { LoaderCircle, type LucideProps } from 'lucide-react';
import { cn } from 'cn';
import styles from './spinner.module.css';

export function Spinner({ className, size = 16, ...props }: LucideProps) {
  return (
    <LoaderCircle
      data-slot="spinner"
      role="status"
      aria-label="加载中"
      size={size}
      className={cn(styles['bread-spinner'], className)}
      {...props}
    >
      <circle cx="12" cy="12" r="9" opacity={0.2} />
    </LoaderCircle>
  );
}
