import type { ComponentProps } from 'react';
import { cn } from 'cn';
import { Button as UiButton } from '@/components/ui/button';
import type { Size } from '@/components/common/size';
import './button.css';

type ButtonProps = Omit<ComponentProps<typeof UiButton>, 'className' | 'size'> & {
  className?: string;
  size?: Size;
};

export function Button({
  variant = 'default',
  size = 'm',
  className,
  ...props
}: ButtonProps) {
  return (
    <UiButton
      {...props}
      variant={variant}
      data-variant={variant}
      data-size={size}
      className={cn('bread-button', className)}
    />
  );
}
