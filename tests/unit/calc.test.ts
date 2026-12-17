import { describe, expect, it } from 'bun:test';
import { compound, depositMaturityValue, depositStatus, depositValue, fundRow, lastMonths, stockRow, summarize, yahooSymbol } from '../../src/lib/calc';
import { emptyData } from '../../src/lib/backup';
import type { Deposit, LiveCache } from '../../src/lib/types';

const fd: Deposit = { id: 'a', institution: 'Example Bank', product: 'Fixed deposit', amount: 100000, rate: 7.1, start: '2025-06-15', maturity: '2027-06-15', compounding: 4 };
const live: LiveCache = {
  quotes: { 'RELIANCE.NS': { symbol: 'RELIANCE.NS', price: 1500, previousClose: 1470 } },
  navs: { '119551': { code: '119551', name: 'Fund', nav: 25, date: '2026-12-15' } }
};

describe('deposits', () => {
  it('matches the Excel tracker formula (₹1,15,114.20 at maturity)', () => {
    expect(compound(100000, 7.1, 4, '2025-06-15', '2027-06-15')).toBe(115114.2);
    expect(depositMaturityValue(fd)).toBe(115114.2);
  });
  it('estimates value today and caps at maturity', () => {
    const mid = depositValue(fd, new Date(2026, 5, 15));
    expect(mid).toBeGreaterThan(100000); expect(mid).toBeLessThan(115114.2);
    expect(depositValue(fd, new Date(2030, 0, 1))).toBe(115114.2);
  });
  it('uses the entered value, and plain balance for savings accounts', () => {
    expect(depositValue({ ...fd, currentValue: 111111 })).toBe(111111);
    expect(depositValue({ id: 'b', institution: 'India Post (Post Office)', product: 'Savings account', amount: 5000 })).toBe(5000);
  });
  it('flags status relative to today', () => {
    expect(depositStatus(fd, new Date(2026, 0, 1))).toBe('Active');
    expect(depositStatus(fd, new Date(2027, 4, 1))).toBe('Maturing soon');
    expect(depositStatus(fd, new Date(2027, 6, 1))).toBe('Matured');
    expect(depositStatus({ ...fd, maturity: undefined })).toBeNull();
  });
});

describe('market holdings', () => {
  it('builds Yahoo symbols without doubling suffixes', () => {
    expect(yahooSymbol({ symbol: ' reliance ', exchange: 'NSE' })).toBe('RELIANCE.NS');
    expect(yahooSymbol({ symbol: 'RELIANCE.NS', exchange: 'NSE' })).toBe('RELIANCE.NS');
    expect(yahooSymbol({ symbol: '500325', exchange: 'BSE' })).toBe('500325.BO');
  });
  it('values stocks and funds from live data, and falls back to cost', () => {
    const s = stockRow({ id: '1', symbol: 'RELIANCE', exchange: 'NSE', quantity: 10, avgPrice: 1000 }, live);
    expect(s.value).toBe(15000); expect(s.gain).toBe(5000); expect(s.day).toBe(300);
    expect(s.dayPct).toBeCloseTo(30 / 1470);
    const none = stockRow({ id: '2', symbol: 'TCS', exchange: 'NSE', quantity: 2, avgPrice: 3000 }, live);
    expect(none.value).toBe(6000); expect(none.gain).toBe(0); expect(none.quote).toBeUndefined();
    expect(fundRow({ id: '3', schemeCode: '119551', name: 'F', units: 100, invested: 2000 }, live).value).toBe(2500);
    expect(fundRow({ id: '4', schemeCode: '000', name: 'F', units: 100, invested: 2000 }, live).value).toBe(2000);
  });
});

describe('summary', () => {
  it('computes net worth, gain and allocation', () => {
    const data = emptyData();
    data.deposits.push({ ...fd, currentValue: 110000 });
    data.stocks.push({ id: '1', symbol: 'RELIANCE', exchange: 'NSE', quantity: 10, avgPrice: 1000 });
    data.funds.push({ id: '3', schemeCode: '119551', name: 'F', units: 100, invested: 2000 });
    data.otherAssets.push({ id: '5', kind: 'PPF', name: 'PPF', value: 50000, invested: 40000 });
    data.liabilities.push({ id: '6', kind: 'Car loan', name: 'Car', outstanding: 30000 });
    const s = summarize(data, live);
    expect(s.assets).toBe(110000 + 15000 + 2500 + 50000);
    expect(s.netWorth).toBe(s.assets - 30000);
    expect(s.gain).toBe(s.assets - (100000 + 10000 + 2000 + 40000));
    expect(s.day).toBe(300);
    expect(s.allocation.map(a => a.name)).toEqual(['Bank & deposits', 'Stocks', 'Mutual funds', 'Retirement, gold & other']);
  });
  it('groups savings into the last 12 months', () => {
    const m = lastMonths([{ id: '1', month: '2026-11', amount: 100, savedTo: 'x' }, { id: '2', month: '2026-11', amount: 50, savedTo: 'x' }], 12, new Date(2026, 11, 17));
    expect(m).toHaveLength(12); expect(m[11].key).toBe('2026-12'); expect(m[10].total).toBe(150);
  });
});
