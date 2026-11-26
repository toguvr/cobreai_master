import type { ReactNode, TextareaHTMLAttributes } from 'react';

const base =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

export function FieldLabel({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">
      {children}
      {hint && <span className="ml-1 font-normal text-slate-400">{hint}</span>}
    </label>
  );
}

export function TextArea({
  label,
  hint,
  id,
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  return (
    <div className={className}>
      <FieldLabel htmlFor={id} hint={hint}>{label}</FieldLabel>
      <textarea id={id} rows={3} className={`${base} resize-y`} {...rest} />
    </div>
  );
}

export const inputClass = base;
