import { describe, expect, it } from 'bun:test';
import { applyBackup, defaultState, makeBackup, normalizeState } from '../../src/lib/backup';

const sample = () => {
  const s = defaultState();
  s.settings.monthlyGoal = 33333;
  s.data.deposits.push({ id: 'd1', institution: 'India Post (Post Office)', product: 'NSC', amount: 50000 });
  s.data.stocks.push({ id: 's1', symbol: 'TCS', exchange: 'NSE', quantity: 3, avgPrice: 3500 });
  return s;
};
const opts = { merge: false, settings: true, data: true };

describe('backup', () => {
  it('round-trips settings and data', () => {
    const text = JSON.stringify(makeBackup(sample(), { settings: true, data: true }));
    const r = applyBackup(defaultState(), text, opts);
    expect(r.state.settings.monthlyGoal).toBe(33333);
    expect(r.state.data.deposits).toHaveLength(1);
    expect(r.message).toBe('Imported settings and 2 records.');
  });
  it('exports settings-only or data-only', () => {
    const cfg = makeBackup(sample(), { settings: true, data: false });
    const dat = makeBackup(sample(), { settings: false, data: true });
    expect(cfg.data).toBeUndefined(); expect(dat.settings).toBeUndefined();
    expect(applyBackup(defaultState(), JSON.stringify(cfg), opts).state.data.deposits).toHaveLength(0);
    expect(applyBackup(defaultState(), JSON.stringify(dat), opts).state.settings.monthlyGoal).toBe(20000);
  });
  it('merges by id without duplicating, replace overwrites', () => {
    const text = JSON.stringify(makeBackup(sample(), { settings: true, data: true }));
    const cur = sample(); cur.data.deposits[0].institution = 'Changed'; cur.data.deposits.push({ id: 'local', institution: 'Mine', product: 'Savings account', amount: 1 });
    const merged = applyBackup(cur, text, { ...opts, merge: true }).state;
    expect(merged.data.deposits.map(d => d.id).sort()).toEqual(['d1', 'local']);
    expect(merged.data.deposits.find(d => d.id === 'd1')!.institution).toBe('India Post (Post Office)');
    expect(applyBackup(cur, text, opts).state.data.deposits.map(d => d.id)).toEqual(['d1']);
  });
  it('does not mutate the current state', () => {
    const cur = sample(); const before = JSON.stringify(cur);
    applyBackup(cur, JSON.stringify(makeBackup(defaultState(), { settings: true, data: true })), opts);
    expect(JSON.stringify(cur)).toBe(before);
  });
  it('rejects bad, foreign and newer files', () => {
    expect(() => applyBackup(defaultState(), '{nope', opts)).toThrow(/not valid JSON/);
    expect(() => applyBackup(defaultState(), '{"app":"Other"}', opts)).toThrow(/not a Savings Tracker/);
    expect(() => applyBackup(defaultState(), '{"app":"SavingsTracker","version":99}', opts)).toThrow(/newer version/);
  });
  it('repairs odd stored data instead of crashing', () => {
    const s = normalizeState({ settings: { monthlyGoal: -5, theme: 'neon' }, data: { stocks: [{ symbol: 'X' }, 7, null] } });
    expect(s.settings.monthlyGoal).toBe(20000); expect(s.settings.theme).toBe('system');
    expect(s.data.stocks).toHaveLength(1); expect(typeof s.data.stocks[0].id).toBe('string');
    expect(normalizeState('garbage').data.funds).toEqual([]);
  });
});
