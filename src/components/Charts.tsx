import { fmtInr } from '@/lib/format';

export const COLORS = ['#4f7cff', '#22b07d', '#f5a524', '#a855f7', '#ef5da8', '#14b8c4'];

export function Donut({ slices }: { slices: { name: string; value: number }[] }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const r = 70, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="Asset allocation">
      <circle cx="90" cy="90" r={r} fill="none" stroke="var(--border)" strokeWidth="26" />
      {total > 0 && slices.map((s, i) => {
        const len = (s.value / total) * c;
        const el = <circle key={s.name} cx="90" cy="90" r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="26"
          strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)" />;
        offset += len;
        return el;
      })}
    </svg>
  );
}

export function Bars({ series, goal }: { series: { label: string; total: number }[]; goal?: number }) {
  const max = Math.max(1, goal ?? 0, ...series.map(s => s.total));
  const w = 600, h = 170, base = 140, bw = w / series.length;
  const y = (v: number) => base - (v / max) * (base - 10);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" role="img" aria-label="Savings in the last 12 months">
      {series.map((s, i) => (
        <g key={s.label + i}>
          <rect x={i * bw + bw * 0.18} y={y(s.total)} width={bw * 0.64} height={base - y(s.total)} rx="4" fill="var(--accent)" opacity={s.total ? 1 : 0.15}>
            <title>{`${s.label}: ${fmtInr(s.total)}`}</title>
          </rect>
          <text x={i * bw + bw / 2} y={base + 18} textAnchor="middle" fontSize="12" fill="var(--muted)">{s.label}</text>
        </g>
      ))}
      {goal ? <g><line x1="0" x2={w} y1={y(goal)} y2={y(goal)} stroke="var(--warn)" strokeDasharray="5 4" /><text x={w - 4} y={y(goal) - 5} textAnchor="end" fontSize="12" fill="var(--warn)">goal {fmtInr(goal)}</text></g> : null}
    </svg>
  );
}
