'use client';
import { EntityPage } from '@/components/EntityPage';
import { Stat } from '@/components/ui';
import { depositMaturityValue, depositStatus, depositValue } from '@/lib/calc';
import { COMPOUNDING, DEPOSIT_PRODUCTS, INSTITUTIONS } from '@/lib/constants';
import { fmtDate, fmtInr, fmtRate } from '@/lib/format';
import { useStore } from '@/lib/store';
import type { Deposit } from '@/lib/types';

export default function DepositsPage() {
  const { state } = useStore();
  const items = state.data.deposits;
  return (
    <EntityPage<Deposit>
      title="Bank & deposits"
      subtitle="Savings accounts, FDs, RDs and post office schemes (NSC, KVP, SCSS, SSY…). The post office is just another institution."
      collection="deposits" items={items} addLabel="Add deposit" sort={(a, b) => (a.maturity ?? '9999').localeCompare(b.maturity ?? '9999')}
      defaults={() => ({ product: 'Fixed deposit', compounding: String(state.settings.defaultCompounding) })}
      cards={<>
        <Stat label="Total deposited" value={fmtInr(items.reduce((a, d) => a + d.amount, 0))} />
        <Stat label="Value today" value={fmtInr(items.reduce((a, d) => a + depositValue(d), 0))} sub="Estimated where rate & dates are given" />
        <Stat label="Maturing in 90 days" value={String(items.filter(d => depositStatus(d) === 'Maturing soon').length)} />
      </>}
      columns={[
        { header: 'Institution', cell: d => <><b>{d.institution}</b><div className="small muted">{d.product}{d.accountNo ? ` · ${d.accountNo}` : ''}</div></> },
        { header: 'Deposited', cell: d => fmtInr(d.amount), right: true },
        { header: 'Rate', cell: d => fmtRate(d.rate), right: true },
        { header: 'Matures', cell: d => fmtDate(d.maturity) },
        { header: 'Value at maturity', cell: d => { const v = depositMaturityValue(d); return v == null ? '—' : fmtInr(v); }, right: true },
        { header: 'Value today', cell: d => <b>{fmtInr(depositValue(d))}</b>, right: true },
        { header: 'Status', cell: d => { const s = depositStatus(d); return s ? <span className={`badge ${s === 'Active' ? 'good' : s === 'Matured' ? 'bad' : 'warn'}`}>{s}</span> : '—'; } }
      ]}
      fields={[
        { key: 'institution', label: 'Bank / institution', type: 'text', required: true, datalist: INSTITUTIONS, placeholder: 'e.g. India Post (Post Office)' },
        { key: 'product', label: 'Type', type: 'select', options: DEPOSIT_PRODUCTS, required: true },
        { key: 'accountNo', label: 'Account / FD / certificate no.', type: 'text' },
        { key: 'amount', label: 'Amount deposited or balance (₹)', type: 'number', required: true },
        { key: 'rate', label: 'Interest rate (% p.a.)', type: 'number' },
        { key: 'compounding', label: 'Compounding per year', type: 'select', options: COMPOUNDING, numeric: true },
        { key: 'start', label: 'Start date', type: 'date' },
        { key: 'maturity', label: 'Maturity date', type: 'date' },
        { key: 'currentValue', label: 'Current value (₹), optional', type: 'number', wide: true, hint: 'Leave blank to estimate FD/NSC/KVP value from rate and dates. For savings accounts and RDs, enter today’s balance here.' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ]}
      check={v => (v.start && v.maturity && v.maturity <= v.start ? 'The maturity date must be after the start date.' : null)}
    />
  );
}
