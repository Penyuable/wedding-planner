import type { InputHTMLAttributes } from 'react';

export function Input({ id, label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string }) {
  return <div className="space-y-1.5">
    <label htmlFor={id} className="block text-sm font-medium">{label}</label>
    <input {...props} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : props['aria-describedby']} className="w-full rounded-md border border-border bg-surface px-3 py-2.5 disabled:opacity-50" />
    {error && <p id={`${id}-error`} className="text-sm text-danger">{error}</p>}
  </div>;
}
