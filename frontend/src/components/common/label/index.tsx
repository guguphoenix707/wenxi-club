import type { ComponentProps, ReactNode } from 'react';
import { cn } from 'cn';
import './label.css';

type LabelProps = Omit<ComponentProps<'label'>, 'children' | 'content'> & {
  content: ReactNode;
  required?: boolean;
};

export function Label({ content, required, className, ...props }: LabelProps) {
  return (
    <label className={cn('bread-label', className)} {...props}>
      {content}
      {required === true ? <span className="bread-label-required">必填</span> : null}
      {required === false ? <span className="bread-label-optional">可选</span> : null}
    </label>
  );
}
