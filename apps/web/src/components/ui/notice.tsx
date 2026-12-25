import type { ReactNode } from 'react';

const colors = {
  neutral: 'border-border text-muted',
  success: 'border-success text-success',
  error: 'border-danger text-danger',
  warning: 'border-warning text-warning',
};

export function Notice({ title, children, tone = 'neutral' }: { title: string; children?: ReactNode; tone?: keyof typeof colors }) {
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border bg-surface p-4 ${colors[tone]}`}>
    <p className="text-sm font-medium">{title}</p>
    {children && <div className="mt-1 text-sm leading-6">{children}</div>}
  </div>;
}
