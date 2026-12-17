'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { yahooSymbol } from './calc';
import { useStore } from './store';
import type { LiveCache, Nav, Quote } from './types';

const LKEY = 'savings-tracker:live:v1';

export interface LiveStatus { loading: boolean; stocksError?: string; fundsError?: string }
interface Live { cache: LiveCache; status: LiveStatus; refresh: () => Promise<void>; hasHoldings: boolean }
const Ctx = createContext<Live | null>(null);

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

export function LiveProvider({ children }: { children: ReactNode }) {
  const { state, ready } = useStore();
  const [cache, setCache] = useState<LiveCache>({ quotes: {}, navs: {} });
  const [status, setStatus] = useState<LiveStatus>({ loading: false });

  const symKey = useMemo(() => [...new Set(state.data.stocks.map(yahooSymbol))].sort().join(','), [state.data.stocks]);
  const codeKey = useMemo(() => [...new Set(state.data.funds.map(f => f.schemeCode))].sort().join(','), [state.data.funds]);

  useEffect(() => {
    try { const raw = localStorage.getItem(LKEY); if (raw) setCache(JSON.parse(raw)); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!cache.fetchedAt) return;
    try { localStorage.setItem(LKEY, JSON.stringify(cache)); } catch { /* ignore */ }
  }, [cache]);

  const refresh = useCallback(async () => {
    if (!symKey && !codeKey) return;
    setStatus(s => ({ ...s, loading: true }));
    const [q, n] = await Promise.allSettled([
      symKey ? getJson<{ quotes: Record<string, Quote>; errors: Record<string, string> }>(`/api/quotes?symbols=${encodeURIComponent(symKey)}`) : Promise.resolve(null),
      codeKey ? getJson<{ navs: Record<string, Nav>; missing: string[] }>(`/api/mf?codes=${encodeURIComponent(codeKey)}`) : Promise.resolve(null)
    ]);
    const next: LiveStatus = { loading: false };
    let gotAny = false;
    setCache(c => {
      const merged: LiveCache = { quotes: { ...c.quotes }, navs: { ...c.navs }, fetchedAt: c.fetchedAt };
      if (q.status === 'fulfilled' && q.value) {
        Object.assign(merged.quotes, q.value.quotes); gotAny ||= Object.keys(q.value.quotes).length > 0;
        const bad = Object.keys(q.value.errors);
        if (bad.length) next.stocksError = `No price for ${bad.join(', ')}`;
      } else if (q.status === 'rejected') next.stocksError = q.reason instanceof Error ? q.reason.message : 'Stock prices unavailable';
      if (n.status === 'fulfilled' && n.value) {
        Object.assign(merged.navs, n.value.navs); gotAny ||= Object.keys(n.value.navs).length > 0;
        if (n.value.missing.length) next.fundsError = `No NAV for scheme ${n.value.missing.join(', ')}`;
      } else if (n.status === 'rejected') next.fundsError = n.reason instanceof Error ? n.reason.message : 'Fund NAVs unavailable';
      if (gotAny) merged.fetchedAt = new Date().toISOString();
      return merged;
    });
    setStatus(next);
  }, [symKey, codeKey]);

  useEffect(() => { if (ready) void refresh(); }, [ready, refresh]);
  useEffect(() => {
    const min = state.settings.autoRefreshMinutes;
    if (!ready || !min) return;
    const id = setInterval(() => { if (!document.hidden) void refresh(); }, min * 60_000);
    return () => clearInterval(id);
  }, [ready, state.settings.autoRefreshMinutes, refresh]);

  const value = useMemo(() => ({ cache, status, refresh, hasHoldings: !!(symKey || codeKey) }), [cache, status, refresh, symKey, codeKey]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLive(): Live {
  const c = useContext(Ctx);
  if (!c) throw new Error('useLive must be used inside <LiveProvider>');
  return c;
}
