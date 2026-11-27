import type { ReactNode } from 'react';
import { cn } from 'cn';
import './theme-box.css';

type ThemeBoxProps = {
  children: ReactNode;
  className?: string;
  theme?: 'lightcoral';
};

export function ThemeBox({ children, className, theme  }: ThemeBoxProps) {
  return (
    <div className={cn('bread-theme-box', className)} data-theme={theme || undefined}>
      {children}
    </div>
  );
}
