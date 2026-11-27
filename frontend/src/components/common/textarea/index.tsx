import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from 'cn';
import { Textarea as UiTextarea } from '@/components/ui/textarea';
import { withFormField } from '@/components/common/with-form-field';
import { Label } from '@/components/common/label';
import type { Size } from '@/components/common/size';
import './textarea.css';

type TextareaProps = ComponentProps<typeof UiTextarea> & {
  label: ReactNode;
  name: string;
  error?: string;
  hint?: ReactNode;
  size?: Size;
};

function Textarea({
  label,
  error,
  hint,
  id,
  className,
  required,
  size,
  name,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const hintId = hint ? `${textareaId}-hint` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="bread-textarea">
      <Label data-size={size} htmlFor={textareaId} content={label} required={required} />
      <UiTextarea
        {...props}
        id={textareaId}
        name={name}
        required={required}
        className={cn('bread-textarea-native', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {hint ? <p id={hintId} className="bread-textarea-hint">{hint}</p> : null}
      {error ? <p id={errorId} className="bread-textarea-error" role="alert">{error}</p> : null}
    </div>
  );
}

export default withFormField(Textarea);
