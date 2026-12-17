import type { Quote } from '../types';

export interface QuoteProvider { name: string; getQuote(symbol: string): Promise<Quote> }

/**
 * Yahoo Finance's public chart endpoint (no key). It is unofficial: NSE/BSE prices are typically ~15 minutes
 * delayed and Yahoo can change or throttle it at any time. To use a licensed feed, add a provider below
 * and select it with STOCK_PROVIDER.
 */
export function parseYahooChart(symbol: string, json: any): Quote {
  const r = json?.chart?.result?.[0];
  if (!r) throw new Error(json?.chart?.error?.description ?? 'No data for this symbol');
  const m = r.meta ?? {};
  const price = m.regularMarketPrice;
  if (typeof price !== 'number') throw new Error('No price available');
  const closes: number[] = (r.indicators?.quote?.[0]?.close ?? []).filter((n: unknown) => typeof n === 'number');
  const previousClose = closes.length >= 2 ? closes[closes.length - 2] : m.chartPreviousClose;
  return {
    symbol,
    name: m.longName ?? m.shortName,
    price,
    previousClose: typeof previousClose === 'number' ? previousClose : undefined,
    currency: m.currency,
    asOf: m.regularMarketTime ? new Date(m.regularMarketTime * 1000).toISOString() : undefined
  };
}

const yahoo: QuoteProvider = {
  name: 'Yahoo Finance',
  async getQuote(symbol) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SavingsTracker/1.0)', Accept: 'application/json' },
        cache: 'no-store', signal: AbortSignal.timeout(10000)
      });
    } catch { throw new Error('Price service unreachable'); } // network failure or timeout, whichever runtime reports it
    if (res.status === 404) throw new Error('Symbol not found');
    if (!res.ok) throw new Error(`Yahoo returned ${res.status}`);
    return parseYahooChart(symbol, await res.json());
  }
};

const providers: Record<string, QuoteProvider> = { yahoo };
export const activeProvider = (): QuoteProvider => providers[process.env.STOCK_PROVIDER ?? 'yahoo'] ?? yahoo;

const cache = new Map<string, { at: number; q: Quote }>();
const TTL_MS = 60_000;
export const __resetQuoteCache = () => cache.clear();

/** Fetches many symbols with small concurrency and a 60 s cache. Failures are reported per symbol. */
export async function getQuotes(symbols: string[]) {
  const quotes: Record<string, Quote> = {};
  const errors: Record<string, string> = {};
  const provider = activeProvider();
  const todo = [...new Set(symbols)];
  for (let i = 0; i < todo.length; i += 5) {
    await Promise.all(todo.slice(i, i + 5).map(async sym => {
      const hit = cache.get(sym);
      if (hit && Date.now() - hit.at < TTL_MS) { quotes[sym] = hit.q; return; }
      try { const q = await provider.getQuote(sym); cache.set(sym, { at: Date.now(), q }); quotes[sym] = q; }
      catch (e) { errors[sym] = e instanceof Error ? e.message : 'Price fetch failed'; }
    }));
  }
  return { quotes, errors, source: provider.name };
}
