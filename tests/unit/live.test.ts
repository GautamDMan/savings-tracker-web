import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { GET as mfRoute } from '../../src/app/api/mf/route';
import { GET as quotesRoute } from '../../src/app/api/quotes/route';
import { __resetAmfiCache, parseNavAll, searchSchemes } from '../../src/lib/server/amfi';
import { __resetQuoteCache, parseYahooChart } from '../../src/lib/server/stocks';

// Mirrors the layout of AMFI's NAVAll.txt: header, category lines, AMC lines, then scheme rows.
const filler = Array.from({ length: 120 }, (_, i) => `${200000 + i};INF000${i};-;Filler Scheme ${i} - Direct - Growth;${10 + i}.5;15-Dec-2026`).join('\n');
const NAVALL = `Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date

Open Ended Schemes(Equity Scheme - Flexi Cap Fund)

Parag Parikh Mutual Fund

122639;INF879O01027;-;Parag Parikh Flexi Cap Fund - Direct Plan - Growth;84.1234;15-Dec-2026
122640;INF879O01019;-;Parag Parikh Flexi Cap Fund - Regular Plan - Growth;76.5;15-Dec-2026
119551;INF209KA12Z1;INF209KA13Z9;Aditya Birla Sun Life Banking & PSU Debt Fund - Direct - IDCW;N.A.;15-Dec-2026
${filler}
`;

const yahooJson = (price: number, closes: (number | null)[]) => ({
  chart: { result: [{ meta: { regularMarketPrice: price, currency: 'INR', longName: 'Reliance Industries Limited', regularMarketTime: 1797000000, chartPreviousClose: 1400 },
    indicators: { quote: [{ close: closes }] } }], error: null }
});

describe('AMFI', () => {
  it('parses scheme rows and skips headers / N.A.', () => {
    const list = parseNavAll(NAVALL);
    expect(list.length).toBe(122);
    expect(list[0]).toEqual({ code: '122639', name: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth', nav: 84.1234, date: '2026-12-15' });
    expect(list.find(s => s.code === '119551')).toBeUndefined();
  });
  it('searches by every word, shorter names first', () => {
    const list = parseNavAll(NAVALL);
    expect(searchSchemes(list, 'parag parikh direct').map(s => s.code)).toEqual(['122639']);
    expect(searchSchemes(list, 'PARAG').map(s => s.code)).toEqual(['122640', '122639'].sort((a, b) => list.find(s => s.code === a)!.name.length - list.find(s => s.code === b)!.name.length));
    expect(searchSchemes(list, 'p')).toEqual([]);
  });
});

describe('Yahoo parsing', () => {
  it('takes price and the previous session close', () => {
    const q = parseYahooChart('RELIANCE.NS', yahooJson(1500, [1380, 1400, 1450, null, 1470, 1498]));
    expect(q).toMatchObject({ symbol: 'RELIANCE.NS', name: 'Reliance Industries Limited', price: 1500, previousClose: 1470, currency: 'INR' });
    expect(q.asOf).toBe(new Date(1797000000 * 1000).toISOString());
  });
  it('throws a readable error when there is no data', () => {
    expect(() => parseYahooChart('X.NS', { chart: { result: null, error: { description: 'No data found' } } })).toThrow('No data found');
  });
});

const realFetch = globalThis.fetch;
const stubFetch = (fn: unknown) => { globalThis.fetch = fn as typeof fetch; };

describe('API routes (upstream mocked)', () => {
  beforeEach(() => { __resetAmfiCache(); __resetQuoteCache(); });
  afterEach(() => { globalThis.fetch = realFetch; });
  const call = (route: (r: Request) => Promise<Response>, qs: string) => route(new Request(`http://localhost/api?${qs}`));

  it('/api/mf returns NAVs, reports missing codes, and searches', async () => {
    const fetchMock = mock().mockResolvedValue(new Response(NAVALL));
    stubFetch(fetchMock);
    const r = await (await call(mfRoute, 'codes=122639,999999')).json();
    expect(r.navs['122639'].nav).toBe(84.1234); expect(r.missing).toEqual(['999999']);
    const s = await (await call(mfRoute, 'q=flexi%20cap')).json();
    expect(s.results).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1); // second request served from the in-memory cache
  });
  it('/api/mf falls back to the second AMFI host and reports 502 when all fail', async () => {
    const f = mock().mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(new Response(NAVALL));
    stubFetch(f);
    expect((await call(mfRoute, 'codes=122639')).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
    __resetAmfiCache();
    stubFetch(mock().mockRejectedValue(new Error('offline')));
    const bad = await call(mfRoute, 'codes=122639');
    expect(bad.status).toBe(502); expect((await bad.json()).error).toBe('AMFI could not be reached');
  });
  it('/api/mf validates input', async () => {
    expect((await call(mfRoute, '')).status).toBe(400);
    expect((await call(mfRoute, 'codes=abc')).status).toBe(400);
  });
  it('/api/quotes returns quotes and per-symbol errors', async () => {
    stubFetch(mock(async (url: string) => url.includes('GOOD')
      ? new Response(JSON.stringify(yahooJson(100, [90, 95, 99])))
      : new Response('{}', { status: 404 })));
    const body = await (await call(quotesRoute, 'symbols=GOOD.NS,BAD.NS')).json();
    expect(body.quotes['GOOD.NS'].price).toBe(100); expect(body.quotes['GOOD.NS'].previousClose).toBe(95);
    expect(body.errors['BAD.NS']).toBe('Symbol not found');
  });
  it('/api/quotes reports an unreachable price service in plain words', async () => {
    stubFetch(mock().mockRejectedValue(new Error('getaddrinfo ENOTFOUND query1.finance.yahoo.com')));
    const body = await (await call(quotesRoute, 'symbols=TCS.NS')).json();
    expect(body.errors['TCS.NS']).toBe('Price service unreachable');
  });
  it('/api/quotes validates input', async () => {
    expect((await call(quotesRoute, '')).status).toBe(400);
    expect((await call(quotesRoute, 'symbols=a%20b;rm')).status).toBe(400);
    expect((await call(quotesRoute, `symbols=${Array.from({ length: 51 }, (_, i) => 'S' + i).join(',')}`)).status).toBe(400);
  });
});
