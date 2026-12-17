'use client';
import { EntityPage } from '@/components/EntityPage';
import { FundSearchField } from '@/components/LookupFields';
import { Gain, Stat, toneOf } from '@/components/ui';
import { fundRow } from '@/lib/calc';
import { fmtDate, fmtInr, fmtInr2, fmtPct, fmtSigned, fmtUnits } from '@/lib/format';
import { useLive } from '@/lib/live';
import { useStore } from '@/lib/store';
import type { Fund } from '@/lib/types';

export default function FundsPage() {
  const { state } = useStore();
  const { cache, status } = useLive();
  const items = state.data.funds;
  const rows = items.map(f => fundRow(f, cache));
  const invested = items.reduce((a, f) => a + f.invested, 0);
  const value = rows.reduce((a, r) => a + r.value, 0);
  return (
    <EntityPage<Fund>
      title="Mutual funds" subtitle="NAVs come from AMFI and update once a day, after markets close." collection="funds" items={items}
      addLabel="Add fund" sort={(a, b) => a.name.localeCompare(b.name)} defaults={() => ({})}
      extra={status.fundsError ? <p className="card callout warn-text">⚠ {status.fundsError}. Funds without a NAV are shown at cost.</p> : null}
      cards={<>
        <Stat label="Invested" value={fmtInr(invested)} />
        <Stat label="Current value" value={fmtInr(value)} />
        <Stat label="Total gain" value={fmtSigned(value - invested)} tone={toneOf(value - invested)} sub={invested ? fmtPct((value - invested) / invested) : undefined} />
        <Stat label="Monthly SIPs" value={fmtInr(items.reduce((a, f) => a + (f.monthlySip ?? 0), 0))} />
      </>}
      columns={[
        { header: 'Fund', cell: f => <><b>{f.name}</b><div className="small muted">#{f.schemeCode} · {fmtUnits(f.units)} units</div></> },
        { header: 'NAV', right: true, cell: f => { const n = cache.navs[f.schemeCode]; return n ? <>{fmtInr2(n.nav)}<div className="small muted">{fmtDate(n.date)}</div></> : <span className="muted">no NAV</span>; } },
        { header: 'Invested', cell: f => fmtInr(f.invested), right: true },
        { header: 'Value', cell: f => <b>{fmtInr(fundRow(f, cache).value)}</b>, right: true },
        { header: 'Gain', right: true, cell: f => { const r = fundRow(f, cache); return <Gain value={r.gain} pct={r.returnPct} />; } },
        { header: 'SIP / month', cell: f => (f.monthlySip ? fmtInr(f.monthlySip) : '—'), right: true }
      ]}
      fields={[
        { key: 'name', label: 'Fund', type: 'custom', keys: ['schemeCode', 'name'], render: ctx => <FundSearchField ctx={ctx} /> },
        { key: 'units', label: 'Units held', type: 'number', required: true },
        { key: 'invested', label: 'Amount invested (₹)', type: 'number', required: true },
        { key: 'monthlySip', label: 'Monthly SIP (₹), optional', type: 'number' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ]}
      check={v => (!v.name?.trim() || !v.schemeCode?.trim() ? 'Pick a fund from the search, or enter its name and AMFI scheme code.' : !/^\d{3,10}$/.test(v.schemeCode) ? 'The scheme code should be a number.' : null)}
    />
  );
}
