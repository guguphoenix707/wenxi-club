import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from 'cn';
import { Input as UiInput } from '@/components/ui/input';
import { Label } from '@/components/common/label';
import './input.css';

type InputProps = ComponentProps<typeof UiInput> & {
  label: ReactNode;
  error?: string;
  hint?: string;
  suffix?: ReactNode;
};

export function Input({
  label,
  error,
  hint,
  suffix,
  id,
  className,
  required,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="bread-input">
      <Label htmlFor={inputId} content={label} required={required} />
      <div className="bread-input-control">
        <div className="bread-input-field">
          <UiInput
            {...props}
            id={inputId}
            required={required}
            className={cn('bread-input-native', className)}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
          />
        </div>
        {suffix}
      </div>
      {hint ? <p id={hintId} className="bread-input-hint">{hint}</p> : null}
      {error ? <p id={errorId} className="bread-input-error" role="alert">{error}</p> : null}
    </div>
  );
}
