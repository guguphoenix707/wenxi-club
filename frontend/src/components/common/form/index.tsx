import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { cn } from 'cn';
import { mapValues, trim } from 'lodash-es';
import {
  FormProvider,
  useForm,
  useFormContext,
  type FieldValues,
  type SubmitHandler,
  type UseFormProps,
} from 'react-hook-form';
import './form.css';

type FormProps<TFieldValues extends FieldValues> = Omit<ComponentProps<'form'>, 'onSubmit'> & {
  busy?: boolean;
  error?: string;
  actions?: ReactNode;
  onSubmit?: SubmitHandler<TFieldValues>;
};

function trimFormValues<T extends FieldValues>(values: T): T {
  return mapValues(values, (value) => (typeof value === 'string' ? trim(value) : value)) as T;
}

export function Form<TFieldValues extends FieldValues>({
  busy = false,
  error,
  actions,
  children,
  onSubmit,
  className,
  ...props
}: FormProps<TFieldValues>) {
  const { handleSubmit } = useFormContext<TFieldValues>();
  const submit = handleSubmit((values, event) => onSubmit?.(trimFormValues(values), event));

  return (
    <form
      {...props}
      className={cn('bread-form', className)}
      aria-busy={busy || undefined}
      onSubmit={submit}
    >
      {children}
      {error ? <p className="bread-form-error" role="alert">{error}</p> : null}
      {actions}
    </form>
  );
}

export function WithForm<TFieldValues extends FieldValues, P extends object>(
  Component: ComponentType<P>,
  options?: UseFormProps<TFieldValues>,
) {
  function ConnectedForm(props: P) {
    const form = useForm<TFieldValues>(options);
    return (
      <FormProvider {...form}>
        <Component {...props} />
      </FormProvider>
    );
  }

  return ConnectedForm;
}
