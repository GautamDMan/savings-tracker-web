'use client';
import { useEffect, useState } from 'react';
import { yahooSymbol } from '@/lib/calc';
import { fmtInr2 } from '@/lib/format';
import type { Nav, Quote } from '@/lib/types';
import type { FieldCtx } from './EntityPage';

/** Stock symbol box with a "Look up" button that checks the symbol against the live price feed. */
export function SymbolField({ ctx }: { ctx: FieldCtx }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const symbol = ctx.values.symbol ?? '';

  async function lookup() {
    if (!symbol.trim()) return;
    setBusy(true); setMsg(null);
    const sym = yahooSymbol({ symbol, exchange: ctx.values.exchange === 'BSE' ? 'BSE' : 'NSE' });
    try {
      const res = await fetch(`/api/quotes?symbols=${encodeURIComponent(sym)}`);
      const body = await res.json();
      const q: Quote | undefined = body.quotes?.[sym];
      if (q) {
        if (!ctx.values.name && q.name) ctx.set('name', q.name);
        setMsg({ ok: true, text: `${q.name ?? sym} · ${fmtInr2(q.price)}` });
      } else setMsg({ ok: false, text: body.errors?.[sym] ?? body.error ?? 'Not found' });
    } catch { setMsg({ ok: false, text: 'Could not reach the price service. You can still save this holding.' }); }
    setBusy(false);
  }

  return (
    <>
      <div className="inline">
        <input value={symbol} placeholder="e.g. RELIANCE" onChange={e => { ctx.set('symbol', e.target.value.toUpperCase()); setMsg(null); }} />
        <button type="button" className="btn" onClick={() => void lookup()} disabled={busy || !symbol.trim()}>{busy ? '…' : 'Look up'}</button>
      </div>
      {msg && <small className={msg.ok ? 'good' : 'bad'}>{msg.text}</small>}
    </>
  );
}

/** Searches AMFI's scheme list by name; the code and name can also be typed in by hand. */
export function FundSearchField({ ctx }: { ctx: FieldCtx }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Nav[]>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (q.trim().length < 3) { setResults([]); setErr(null); return; }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/mf?q=${encodeURIComponent(q)}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? 'Search failed');
        setResults(body.results); setErr(null);
      } catch (e) { setResults([]); setErr(e instanceof Error ? e.message : 'Search failed'); }
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="fundsearch">
      <input placeholder="Search by fund name, e.g. “parag parikh flexi cap direct growth”" value={q} onChange={e => setQ(e.target.value)} />
      {err && <small className="bad">{err}. You can enter the scheme code and name below by hand.</small>}
      {results.length > 0 && (
        <ul className="results">
          {results.map(r => (
            <li key={r.code}>
              <button type="button" onClick={() => { ctx.setMany({ schemeCode: r.code, name: r.name }); setQ(''); setResults([]); }}>
                {r.name} <span className="muted small">#{r.code} · NAV {fmtInr2(r.nav)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="formgrid tight">
        <label><span>Scheme name *</span><input value={ctx.values.name ?? ''} onChange={e => ctx.set('name', e.target.value)} /></label>
        <label><span>AMFI scheme code *</span><input inputMode="numeric" value={ctx.values.schemeCode ?? ''} onChange={e => ctx.set('schemeCode', e.target.value.trim())} /></label>
      </div>
    </div>
  );
}
