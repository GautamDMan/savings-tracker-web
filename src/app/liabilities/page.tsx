'use client';
import { EntityPage } from '@/components/EntityPage';
import { Stat } from '@/components/ui';
import { LIABILITY_KINDS } from '@/lib/constants';
import { fmtInr, fmtRate } from '@/lib/format';
import { useStore } from '@/lib/store';
import type { Liability } from '@/lib/types';

export default function LiabilitiesPage() {
  const { state } = useStore();
  const items = state.data.liabilities;
  return (
    <EntityPage<Liability>
      title="Loans & liabilities" subtitle="What you owe. It is subtracted from your assets to give net worth." collection="liabilities" items={items}
      addLabel="Add loan" sort={(a, b) => b.outstanding - a.outstanding} defaults={() => ({ kind: 'Home loan' })}
      cards={<><Stat label="Total outstanding" value={fmtInr(items.reduce((a, x) => a + x.outstanding, 0))} /><Stat label="Monthly EMIs" value={fmtInr(items.reduce((a, x) => a + (x.emi ?? 0), 0))} /></>}
      columns={[
        { header: 'Liability', cell: l => <><b>{l.name}</b><div className="small muted">{l.kind}</div></> },
        { header: 'Outstanding', cell: l => <b>{fmtInr(l.outstanding)}</b>, right: true },
        { header: 'Rate', cell: l => fmtRate(l.rate), right: true },
        { header: 'EMI / month', cell: l => (l.emi ? fmtInr(l.emi) : '—'), right: true }
      ]}
      fields={[
        { key: 'kind', label: 'Type', type: 'select', options: LIABILITY_KINDS, required: true },
        { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'e.g. HDFC home loan' },
        { key: 'outstanding', label: 'Outstanding amount (₹)', type: 'number', required: true },
        { key: 'rate', label: 'Interest rate (% p.a.)', type: 'number' },
        { key: 'emi', label: 'EMI per month (₹)', type: 'number' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ]}
    />
  );
}
