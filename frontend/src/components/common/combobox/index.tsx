import { Check, ChevronDown, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from 'cn';
import { compact, concat, filter, find, findIndex, includes, isArray, toLower, trim } from 'lodash-es';
import { Controller, useFormContext, type FieldValues } from 'react-hook-form';
import { Label } from '@/components/common/label';
import './combobox.css';

export type ComboboxOption = {
  value: string;
  label: string;
};

export type ComboboxProps = {
  label: ReactNode;
  options: readonly ComboboxOption[];
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange?: (value: string[]) => void;
  onBlur?: () => void;
  error?: string;
  hint?: ReactNode;
  placeholder?: string;
  id?: string;
  className?: string;
  required?: boolean;
  disabled?: boolean;
};

function labelText(label: ReactNode) {
  return typeof label === 'string' ? label : '';
}

function optionLabel(options: readonly ComboboxOption[], value: string) {
  return find(options, { value })?.label ?? value;
}

export function Combobox({
  label,
  options,
  value,
  defaultValue = [],
  onChange,
  onBlur,
  error,
  hint,
  placeholder,
  id,
  className,
  required,
  disabled = false,
}: ComboboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listId = `${inputId}-options`;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = compact([hintId, errorId]).join(' ') || undefined;
  const input = useRef<HTMLInputElement>(null);
  const activeOption = useRef<HTMLLIElement>(null);
  const [uncontrolled, setUncontrolled] = useState<string[]>(() => [...defaultValue]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState('');
  const selected = value === undefined ? uncontrolled : [...value];
  const name = labelText(label);
  const search = toLower(trim(query));
  const results = filter(options, (option) => includes(toLower(option.label), search));
  const activeIndex = findIndex(results, { value: active });

  useEffect(() => {
    if (open && activeIndex >= 0) activeOption.current?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  function update(next: string[]) {
    if (value === undefined) setUncontrolled(next);
    onChange?.(next);
  }

  function close() {
    setOpen(false);
    setQuery('');
    setActive('');
  }

  function toggle(optionValue: string) {
    update(includes(selected, optionValue) ? filter(selected, (item) => item !== optionValue) : concat(selected, optionValue));
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (disabled || event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        if (!results.length) return;
        event.preventDefault();
        setOpen(true);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const start = step === 1 ? 0 : results.length - 1;
        const next = open && activeIndex >= 0 ? (activeIndex + step + results.length) % results.length : start;
        setActive(results[next]?.value ?? '');
        break;
      }
      case 'Enter':
        if (open && results.length) {
          event.preventDefault();
          const option = results[Math.max(activeIndex, 0)];
          setActive(option.value);
          toggle(option.value);
        }
        break;
      case 'Escape':
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        break;
      default:
        break;
    }
  }

  return (
    <div className={cn('bread-combobox', className)}>
      <Label htmlFor={inputId} content={label} required={required} />
      <div className="bread-combobox-control" data-open={open || undefined}>
        <input
          ref={input}
          id={inputId}
          className="bread-combobox-native"
          role="combobox"
          type="text"
          autoComplete="off"
          disabled={disabled}
          aria-autocomplete="list"
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          value={query}
          placeholder={placeholder ?? (name ? `搜索或选择${name}` : '搜索或选择')}
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onClick={() => {
            if (!disabled) setOpen(true);
          }}
          onBlur={() => {
            close();
            onBlur?.();
          }}
          onKeyDown={handleKey}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive('');
            setOpen(true);
          }}
        />
        <ChevronDown className="bread-combobox-chevron" aria-hidden="true" size={16} />
        {open && (
          <div className="bread-combobox-popup">
            {results.length ? (
              <ul id={listId} className="bread-combobox-options" role="listbox" aria-label={name ? `${name}选项` : '选项'} aria-multiselectable="true">
                {results.map((option, index) => {
                  const checked = includes(selected, option.value);
                  return (
                    <li
                      key={option.value}
                      id={`${listId}-${index}`}
                      ref={index === activeIndex ? activeOption : undefined}
                      className="bread-combobox-option"
                      data-active={index === activeIndex || undefined}
                      role="option"
                      aria-selected={checked}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setActive(option.value);
                        toggle(option.value);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                          event.preventDefault();
                          close();
                          input.current?.focus();
                          return;
                        }
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        setActive(option.value);
                        toggle(option.value);
                      }}
                    >
                      <span>{option.label}</span>
                      {checked ? <Check size={16} aria-hidden="true" /> : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="bread-combobox-empty" role="status">{name ? `没有匹配的${name}` : '没有匹配项'}</p>
            )}
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <ul className="bread-combobox-selection" aria-label={name ? `已选${name}` : '已选项'}>
          {selected.map((optionValue) => {
            const text = optionLabel(options, optionValue);
            return (
              <li key={optionValue}>
                <button
                  type="button"
                  className="bread-combobox-chip"
                  disabled={disabled}
                  aria-label={name ? `移除${name}：${text}` : `移除：${text}`}
                  onClick={() => {
                    toggle(optionValue);
                    input.current?.focus();
                    close();
                  }}
                >
                  <span>{text}</span>
                  <X size={13} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hint ? <p id={hintId} className="bread-combobox-hint">{hint}</p> : null}
      {error ? <p id={errorId} className="bread-combobox-error" role="alert">{error}</p> : null}
    </div>
  );
}

type FormComboboxProps = Omit<ComboboxProps, 'value' | 'defaultValue' | 'onChange'> & {
  name: string;
};

export function FormCombobox({ name, error, ...props }: FormComboboxProps) {
  const { control } = useFormContext<FieldValues>();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Combobox
          {...props}
          value={isArray(field.value) ? field.value : []}
          onChange={field.onChange}
          onBlur={field.onBlur}
          error={error ?? fieldState.error?.message}
        />
      )}
    />
  );
}

export default FormCombobox;
