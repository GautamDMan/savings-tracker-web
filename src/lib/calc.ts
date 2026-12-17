import { COMPOUNDING_PRODUCTS } from './constants';
import type { Data, Deposit, Fund, LiveCache, Saving, Stock } from './types';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Whole days since the epoch for an ISO date string or a (local) Date. DST-safe. */
export function dayNum(d: string | Date): number {
  if (typeof d === 'string') {
    const [y, m, dd] = d.slice(0, 10).split('-').map(Number);
    return Date.UTC(y, m - 1, dd) / 86400000;
  }
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}

/** principal × (1 + r/n) ^ (n × days/365), the same formula as the Excel tracker. */
export function compound(principal: number, ratePct: number, n: number, from: string, to: string | Date): number {
  const days = Math.max(0, dayNum(to) - dayNum(from));
  const periods = Math.max(1, n || 4);
  return round2(principal * Math.pow(1 + ratePct / 100 / periods, (periods * days) / 365));
}

const canEstimate = (d: Deposit) => !!(d.rate && d.start && d.maturity && COMPOUNDING_PRODUCTS.has(d.product));

export function depositValue(d: Deposit, today = new Date()): number {
  if (d.currentValue != null) return d.currentValue;
  if (canEstimate(d)) {
    const end = dayNum(today) < dayNum(d.maturity!) ? today : d.maturity!;
    return compound(d.amount, d.rate!, d.compounding ?? 4, d.start!, end);
  }
  return d.amount;
}

export function depositMaturityValue(d: Deposit): number | undefined {
  return canEstimate(d) ? compound(d.amount, d.rate!, d.compounding ?? 4, d.start!, d.maturity!) : undefined;
}

export type DepositStatus = 'Active' | 'Maturing soon' | 'Matured';
export function depositStatus(d: Deposit, today = new Date()): DepositStatus | null {
  if (!d.maturity) return null;
  const days = dayNum(d.maturity) - dayNum(today);
  return days < 0 ? 'Matured' : days <= 90 ? 'Maturing soon' : 'Active';
}

export const yahooSymbol = (s: Pick<Stock, 'symbol' | 'exchange'>) =>
  `${s.symbol.trim().toUpperCase().replace(/\.(NS|BO)$/, '')}.${s.exchange === 'BSE' ? 'BO' : 'NS'}`;

export function stockRow(s: Stock, live: LiveCache) {
  const quote = live.quotes[yahooSymbol(s)];
  const invested = s.quantity * s.avgPrice;
  const value = quote ? s.quantity * quote.price : invested; // no live price yet: show at cost
  const hasPrev = quote?.previousClose != null && quote.previousClose > 0;
  return {
    quote, invested, value, gain: value - invested,
    returnPct: invested > 0 ? (value - invested) / invested : 0,
    day: hasPrev ? s.quantity * (quote!.price - quote!.previousClose!) : 0,
    dayPct: hasPrev ? quote!.price / quote!.previousClose! - 1 : undefined
  };
}

export function fundRow(f: Fund, live: LiveCache) {
  const nav = live.navs[f.schemeCode];
  const value = nav ? Math.round(f.units * nav.nav * 100) / 100 : f.invested; // no NAV yet: show at cost
  return { nav, value, gain: value - f.invested, returnPct: f.invested > 0 ? (value - f.invested) / f.invested : 0 };
}

const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);

export function summarize(data: Data, live: LiveCache, today = new Date()) {
  const dep = { value: sum(data.deposits, d => depositValue(d, today)), invested: sum(data.deposits, d => d.amount) };
  const st = data.stocks.map(s => stockRow(s, live));
  const stocks = { value: sum(st, r => r.value), invested: sum(st, r => r.invested), day: sum(st, r => r.day) };
  const fu = data.funds.map(f => fundRow(f, live));
  const funds = { value: sum(fu, r => r.value), invested: sum(data.funds, f => f.invested) };
  const other = { value: sum(data.otherAssets, a => a.value), invested: sum(data.otherAssets, a => a.invested ?? a.value) };
  const assets = dep.value + stocks.value + funds.value + other.value;
  const liabilities = sum(data.liabilities, l => l.outstanding);
  const invested = dep.invested + stocks.invested + funds.invested + other.invested;
  return {
    deposits: dep, stocks, funds, other, assets, liabilities,
    netWorth: assets - liabilities, invested, gain: assets - invested, day: stocks.day,
    allocation: [
      { name: 'Bank & deposits', value: dep.value },
      { name: 'Stocks', value: stocks.value },
      { name: 'Mutual funds', value: funds.value },
      { name: 'Retirement, gold & other', value: other.value }
    ].filter(a => a.value > 0)
  };
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Total saved in each of the last n calendar months (oldest first). */
export function lastMonths(savings: Saving[], n = 12, now = new Date()) {
  const out: { key: string; label: string; total: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = monthKey(d);
    out.push({ key, label: d.toLocaleString('en-IN', { month: 'short' }), total: sum(savings.filter(s => s.month === key), s => s.amount) });
  }
  return out;
}
