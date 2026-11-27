import type { ComponentProps } from 'react';
import { cn } from 'cn';
import { Button as UiButton } from '@/components/ui/button';
import './button.css';

type UiButtonProps = Omit<ComponentProps<typeof UiButton>, 'className'> & {
  className?: string;
};

export function Button({
  variant = 'default',
  size = 'default',
  className,
  ...props
}: UiButtonProps) {
  return (
    <UiButton
      {...props}
      variant={variant}
      size={size}
      data-variant={variant}
      data-size={size}
      className={cn('bread-button', className)}
    />
  );
}
