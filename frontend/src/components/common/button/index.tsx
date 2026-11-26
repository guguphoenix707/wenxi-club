import type { ComponentProps } from 'react';
import cx from 'classnames';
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
      className={cx('bread-button', className)}
    />
  );
}
