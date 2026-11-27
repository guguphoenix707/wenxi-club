import { useId, type ComponentProps, type ReactNode } from 'react';
import cx from 'classnames';
import { Textarea as UiTextarea } from '@/components/ui/textarea';
import './textarea.css';

type TextareaProps = ComponentProps<typeof UiTextarea> & {
  label: ReactNode;
  name: string;
  error?: string;
  hint?: ReactNode;
};

export function Textarea({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const hintId = hint ? `${textareaId}-hint` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="bread-textarea">
      <label className="bread-textarea-label" htmlFor={textareaId}>{label}</label>
      <UiTextarea
        {...props}
        id={textareaId}
        className={cx('bread-textarea-native', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {hint ? <p id={hintId} className="bread-textarea-hint">{hint}</p> : null}
      {error ? <p id={errorId} className="bread-textarea-error" role="alert">{error}</p> : null}
    </div>
  );
}
