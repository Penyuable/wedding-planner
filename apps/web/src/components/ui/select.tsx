import type { SelectHTMLAttributes } from 'react';
export function Select({id,label,children,...props}:SelectHTMLAttributes<HTMLSelectElement>&{id:string;label:string}) {
  return <div className="space-y-1.5"><label htmlFor={id} className="block text-sm font-medium">{label}</label><select {...props} id={id} className="w-full rounded-md border border-border bg-surface px-3 py-2.5 disabled:opacity-50">{children}</select></div>;
}
