// Form controls that work with React Hook Form's register() and show validation messages.
import { forwardRef, useId } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const controlClass = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400';

function Wrapper({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, FieldProps & InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ label, error, hint, ...rest }, ref) {
    const id = useId();
    return (
      <Wrapper id={id} label={label} error={error} hint={hint}>
        <input id={id} ref={ref} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className={`${controlClass} ${error ? 'border-red-400' : 'border-slate-300'}`} {...rest} />
      </Wrapper>
    );
  },
);

export const TextAreaField = forwardRef<HTMLTextAreaElement, FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextAreaField({ label, error, hint, ...rest }, ref) {
    const id = useId();
    return (
      <Wrapper id={id} label={label} error={error} hint={hint}>
        <textarea id={id} ref={ref} rows={3} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className={`${controlClass} ${error ? 'border-red-400' : 'border-slate-300'}`} {...rest} />
      </Wrapper>
    );
  },
);

export const SelectField = forwardRef<HTMLSelectElement, FieldProps & SelectHTMLAttributes<HTMLSelectElement>>(
  function SelectField({ label, error, hint, children, ...rest }, ref) {
    const id = useId();
    return (
      <Wrapper id={id} label={label} error={error} hint={hint}>
        <select id={id} ref={ref} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className={`${controlClass} ${error ? 'border-red-400' : 'border-slate-300'}`} {...rest}>
          {children}
        </select>
      </Wrapper>
    );
  },
);
