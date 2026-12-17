'use client';
import { EntityPage } from '@/components/EntityPage';
import { SymbolField } from '@/components/LookupFields';
import { Gain, Stat, toneOf } from '@/components/ui';
import { stockRow, yahooSymbol } from '@/lib/calc';
import { fmtInr, fmtInr2, fmtPct, fmtSigned, timeAgo } from '@/lib/format';
import { useLive } from '@/lib/live';
import { useStore } from '@/lib/store';
import type { Stock } from '@/lib/types';

export default function StocksPage() {
  const { state } = useStore();
  const { cache, status } = useLive();
  const items = state.data.stocks;
  const rows = items.map(s => stockRow(s, cache));
  const invested = rows.reduce((a, r) => a + r.invested, 0);
  const value = rows.reduce((a, r) => a + r.value, 0);
  const day = rows.reduce((a, r) => a + r.day, 0);
  return (
    <EntityPage<Stock>
      title="Stocks" subtitle="NSE and BSE holdings with live prices (about 15 minutes delayed)." collection="stocks" items={items}
      addLabel="Add stock" sort={(a, b) => a.symbol.localeCompare(b.symbol)}
      defaults={() => ({ exchange: 'NSE' })}
      extra={status.stocksError ? <p className="card callout warn-text">⚠ {status.stocksError}. Holdings without a price are shown at cost.</p> : null}
      cards={<>
        <Stat label="Invested" value={fmtInr(invested)} />
        <Stat label="Current value" value={fmtInr(value)} />
        <Stat label="Total gain" value={fmtSigned(value - invested)} tone={toneOf(value - invested)} sub={invested ? fmtPct((value - invested) / invested) : undefined} />
        <Stat label="Today" value={fmtSigned(day)} tone={toneOf(day)} />
      </>}
      columns={[
        { header: 'Stock', cell: s => <><b>{s.name || s.symbol}</b><div className="small muted">{s.symbol.toUpperCase()} · {s.exchange}</div></> },
        { header: 'Qty', cell: s => s.quantity, right: true },
        { header: 'Avg buy', cell: s => fmtInr2(s.avgPrice), right: true },
        { header: 'Price', right: true, cell: s => {
          const r = stockRow(s, cache);
          return r.quote ? <>{fmtInr2(r.quote.price)}<div className={`small ${toneOf(r.dayPct ?? 0) ?? ''}`}>{r.dayPct != null ? fmtPct(r.dayPct) : ''}</div><div className="small muted">{timeAgo(r.quote.asOf)}</div></> : <span className="muted">no price</span>;
        } },
        { header: 'Invested', cell: s => fmtInr(stockRow(s, cache).invested), right: true },
        { header: 'Value', cell: s => <b>{fmtInr(stockRow(s, cache).value)}</b>, right: true },
        { header: 'Gain', right: true, cell: s => { const r = stockRow(s, cache); return <Gain value={r.gain} pct={r.returnPct} />; } }
      ]}
      fields={[
        { key: 'symbol', label: 'NSE / BSE symbol', type: 'custom', keys: ['symbol'], render: ctx => <SymbolField ctx={ctx} /> },
        { key: 'exchange', label: 'Exchange', type: 'select', options: ['NSE', 'BSE'], required: true },
        { key: 'name', label: 'Company name (optional)', type: 'text', wide: true },
        { key: 'quantity', label: 'Quantity', type: 'number', required: true },
        { key: 'avgPrice', label: 'Average buy price (₹)', type: 'number', required: true },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ]}
      check={v => (!v.symbol?.trim() ? 'Enter the stock symbol.' : yahooSymbol({ symbol: v.symbol, exchange: 'NSE' }).length < 4 ? 'That symbol looks too short.' : null)}
    />
  );
}
