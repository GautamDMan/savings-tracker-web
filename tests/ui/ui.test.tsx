import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, mock } from 'bun:test';
import type { ReactNode } from 'react';
import DepositsPage from '../../src/app/deposits/page';
import Dashboard from '../../src/app/page';
import FundsPage from '../../src/app/mutual-funds/page';
import SettingsPage from '../../src/app/settings/page';
import StocksPage from '../../src/app/stocks/page';
import { LiveProvider } from '../../src/lib/live';
import { StoreProvider } from '../../src/lib/store';

// make <dialog> modal behaviour deterministic in the test DOM
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
});

const wrap = (ui: ReactNode) => render(<StoreProvider><LiveProvider>{ui}</LiveProvider></StoreProvider>);
const field = (label: RegExp | string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: RegExp | string, value: string) => fireEvent.change(field(label), { target: { value } });

const realFetch = globalThis.fetch;
const realConfirm = globalThis.confirm;
const setConfirm = (v: boolean) => { globalThis.confirm = (() => v) as typeof confirm; };

beforeEach(() => {
  localStorage.clear();
  globalThis.fetch = (mock(async (url: string) => {
    if (url.startsWith('/api/quotes')) return new Response(JSON.stringify({ quotes: { 'RELIANCE.NS': { symbol: 'RELIANCE.NS', name: 'Reliance Industries Limited', price: 1500, previousClose: 1470, asOf: new Date().toISOString() } }, errors: {} }));
    if (url.startsWith('/api/mf?q=')) return new Response(JSON.stringify({ results: [{ code: '122639', name: 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth', nav: 84, date: '2026-12-15' }] }));
    if (url.startsWith('/api/mf?codes')) return new Response(JSON.stringify({ navs: { '122639': { code: '122639', name: 'PPFAS', nav: 84, date: '2026-12-15' } }, missing: [] }));
    return new Response('{}', { status: 404 });
  }) as unknown) as typeof fetch;
});
afterEach(() => { cleanup(); globalThis.fetch = realFetch; globalThis.confirm = realConfirm; });

describe('UI flows', () => {
  it('adds a post office deposit as a type of bank, then edits and deletes it', async () => {
    wrap(<DepositsPage />);
    await screen.findByText(/Nothing here yet/);
    fireEvent.click(screen.getByText(/Add deposit/));
    type(/Bank \/ institution/, 'India Post (Post Office)');
    fireEvent.change(field(/^Type/), { target: { value: 'NSC' } });
    type(/Amount deposited/, '50000'); type(/Interest rate/, '7.7');
    type(/Start date/, '2025-01-10'); type(/Maturity date/, '2030-01-10');
    fireEvent.click(screen.getByText('Save'));
    const row = (await screen.findByText('India Post (Post Office)')).closest('tr')!;
    expect(within(row).getByText(/NSC/)).toBeTruthy();
    expect(within(row).getAllByText(/₹/).length).toBeGreaterThan(2);
    // persisted
    await waitFor(() => expect(JSON.parse(localStorage.getItem('savings-tracker:v1')!).data.deposits).toHaveLength(1));
    // validation
    fireEvent.click(screen.getByText(/Add deposit/));
    fireEvent.click(screen.getByText('Save'));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Bank / institution is required.');
    fireEvent.click(screen.getByText('Cancel'));
    // delete
    setConfirm(true);
    fireEvent.click(within(row).getByText('Delete'));
    await screen.findByText(/Nothing here yet/);
  });

  it('adds a stock (live price, gain) and a fund (search, NAV) and the dashboard totals them', async () => {
    const { unmount } = wrap(<StocksPage />);
    await screen.findByText(/Nothing here yet/);
    fireEvent.click(screen.getByText(/Add stock/));
    type('Quantity *', '10'); type(/Average buy price/, '1000');
    fireEvent.change(screen.getByPlaceholderText('e.g. RELIANCE'), { target: { value: 'reliance' } });
    fireEvent.click(screen.getByText('Look up'));
    expect(await screen.findByText(/Reliance Industries Limited · ₹1,500.00/)).toBeTruthy();
    fireEvent.click(screen.getByText('Save'));
    await screen.findByText('RELIANCE · NSE');
    await waitFor(() => expect(screen.getAllByText('₹15,000').length).toBeGreaterThan(0));   // 10 × 1500 live
    expect(screen.getAllByText('+₹5,000').length).toBeGreaterThan(0);                          // gain vs cost
    unmount();

    const f = wrap(<FundsPage />);
    await screen.findByText(/Nothing here yet/);
    fireEvent.click(screen.getByText(/Add fund/));
    fireEvent.change(screen.getByPlaceholderText(/Search by fund name/), { target: { value: 'parag parikh' } });
    fireEvent.click(await screen.findByText(/Parag Parikh Flexi Cap Fund/, {}, { timeout: 2000 }));
    type(/Units held/, '100'); type(/Amount invested/, '5000');
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getAllByText('₹8,400').length).toBeGreaterThan(0));      // 100 × 84 live NAV
    f.unmount();

    wrap(<Dashboard />);
    // net worth = 15,000 (stock) + 8,400 (fund)
    await waitFor(() => expect(screen.getAllByText('₹23,400').length).toBeGreaterThan(0));
  });

  it('exports a backup and imports it back (merge and replace)', async () => {
    localStorage.setItem('savings-tracker:v1', JSON.stringify({ settings: { monthlyGoal: 777 }, data: { deposits: [{ id: 'x', institution: 'SBI', product: 'Savings account', amount: 10 }] } }));
    wrap(<SettingsPage />);
    const created: Blob[] = [];
    (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = b => { created.push(b); return 'blob:x'; };
    (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => {};
    HTMLAnchorElement.prototype.click = () => {};
    fireEvent.click(await screen.findByText(/Export backup/));
    expect(await screen.findByText('Backup downloaded.')).toBeTruthy();
    const text = await created[0].text();
    expect(JSON.parse(text)).toMatchObject({ app: 'SavingsTracker', settings: { monthlyGoal: 777 }, data: { deposits: [{ id: 'x' }] } });

    // wipe, then import the file we just exported (Replace asks for confirmation)
    setConfirm(true);
    fireEvent.click(screen.getByText('Delete all data…'));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('savings-tracker:v1')!).data.deposits).toHaveLength(0));
    fireEvent.click(screen.getByLabelText(/Replace: overwrite/));
    const input = document.querySelector('input[type=file]') as HTMLInputElement;
    const file = new File([text], 'b.json', { type: 'application/json' }); (file as unknown as { text: () => Promise<string> }).text = async () => text;
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText('Imported settings and 1 record.')).toBeTruthy();
    await waitFor(() => expect(JSON.parse(localStorage.getItem('savings-tracker:v1')!).settings.monthlyGoal).toBe(777));
  });
});
