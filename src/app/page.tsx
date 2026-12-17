'use client';
import Link from 'next/link';
import { Bars, COLORS, Donut } from '@/components/Charts';
import { PageHead, Stat, toneOf } from '@/components/ui';
import { depositStatus, depositValue, lastMonths, summarize } from '@/lib/calc';
import { fmtDate, fmtInr, fmtPct, fmtSigned, timeAgo } from '@/lib/format';
import { useLive } from '@/lib/live';
import { useStore } from '@/lib/store';

export default function Dashboard() {
  const { state } = useStore();
  const { cache } = useLive();
  const { data, settings } = state;
  const s = summarize(data, cache);
  const months = lastMonths(data.savings, 12);
  const soon = data.deposits.filter(d => depositStatus(d) === 'Maturing soon').sort((a, b) => a.maturity!.localeCompare(b.maturity!));
  const empty = Object.values(data).every(l => l.length === 0);

  return (
    <>
      <PageHead title="Dashboard" subtitle={cache.fetchedAt ? `Live prices updated ${timeAgo(cache.fetchedAt)}` : 'Your money at a glance'} />
      {empty && (
        <div className="card callout">
          <strong>Welcome!</strong> Start by adding a <Link href="/deposits">bank or post office deposit</Link>, a <Link href="/stocks">stock</Link> or a{' '}
          <Link href="/mutual-funds">mutual fund</Link>. Prices for stocks and funds update automatically. Your data stays in this browser; use{' '}
          <Link href="/settings">Settings &amp; backup</Link> to export it.
        </div>
      )}
      <div className="cards">
        <Stat label="Net worth" value={fmtInr(s.netWorth)} sub={`Assets ${fmtInr(s.assets)} − liabilities ${fmtInr(s.liabilities)}`} />
        <Stat label="Total gain" value={fmtSigned(s.gain)} tone={toneOf(s.gain)} sub={s.invested > 0 ? `${fmtPct(s.gain / s.invested)} on ${fmtInr(s.invested)} invested` : undefined} />
        <Stat label="Today's change (stocks)" value={fmtSigned(s.day)} tone={toneOf(s.day)} sub={data.stocks.length ? 'vs previous close' : 'Add stocks to see this'} />
        <Stat label="Saved this year" value={fmtInr(data.savings.filter(x => x.month.startsWith(String(new Date().getFullYear()))).reduce((a, x) => a + x.amount, 0))} sub={`Goal ${fmtInr(settings.monthlyGoal)} / month`} />
      </div>

      <div className="grid2">
        <section className="card">
          <h2>Where your money is</h2>
          {s.allocation.length === 0 ? <p className="muted">No assets yet.</p> : (
            <div className="donutrow">
              <Donut slices={s.allocation} />
              <ul className="legend">
                {s.allocation.map((a, i) => (
                  <li key={a.name}><i style={{ background: COLORS[i % COLORS.length] }} />{a.name}
                    <b>{fmtInr(a.value)}</b><span className="muted small">{((a.value / s.assets) * 100).toFixed(1)}%</span></li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <section className="card">
          <h2>Savings, last 12 months</h2>
          <Bars series={months} goal={settings.monthlyGoal} />
        </section>
      </div>

      {soon.length > 0 && (
        <section className="card">
          <h2>Maturing in the next 90 days</h2>
          <ul className="plain">
            {soon.map(d => <li key={d.id}><b>{d.institution}</b> {d.product} · {fmtDate(d.maturity)} <span className="muted">· {fmtInr(depositValue(d))} today</span></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
