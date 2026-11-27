import type { ComponentType } from 'react';
import { useFormContext, type FieldValues } from 'react-hook-form';

export function withFormField<P extends { name?: string }>(Component: ComponentType<P>) {
  function Field(props: P & { name: string }) {
    const { register } = useFormContext<FieldValues>();
    return <Component {...props} {...register(props.name)} name={props.name} />;
  }

  return Field;
}
