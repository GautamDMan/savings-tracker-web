import type { ReactNode } from 'react';
import { fmtInr, fmtPct, fmtSigned } from '@/lib/format';

export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="card stat">
      <div className="muted small">{label}</div>
      <div className={`big ${tone ?? ''}`}>{value}</div>
      {sub && <div className="small muted">{sub}</div>}
    </div>
  );
}

export const toneOf = (v: number): 'good' | 'bad' | undefined => (v > 0.005 ? 'good' : v < -0.005 ? 'bad' : undefined);

export function Gain({ value, pct }: { value: number; pct?: number }) {
  return (
    <span className={toneOf(value)}>
      {fmtSigned(value)}
      {pct != null && <div className="small">{fmtPct(pct)}</div>}
    </span>
  );
}

export const Money = ({ v }: { v: number }) => <>{fmtInr(v)}</>;

export function PageHead({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="pagehead">
      <div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>
      <div>{children}</div>
    </header>
  );
}
