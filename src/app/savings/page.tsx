'use client';
import { EntityPage } from '@/components/EntityPage';
import { Stat, toneOf } from '@/components/ui';
import { monthKey } from '@/lib/calc';
import { DESTINATIONS } from '@/lib/constants';
import { fmtInr, fmtMonth, fmtSigned } from '@/lib/format';
import { useStore } from '@/lib/store';
import type { Saving } from '@/lib/types';

export default function SavingsPage() {
  const { state } = useStore();
  const goal = state.settings.monthlyGoal;
  const items = state.data.savings;
  const year = String(new Date().getFullYear());
  return (
    <EntityPage<Saving>
      title="Monthly savings" subtitle="Log what you set aside each month and where it went." collection="savings" items={items}
      addLabel="Add saving" sort={(a, b) => b.month.localeCompare(a.month)}
      defaults={() => ({ month: monthKey(new Date()), savedTo: DESTINATIONS[0] })}
      cards={<>
        <Stat label="Total saved" value={fmtInr(items.reduce((a, x) => a + x.amount, 0))} />
        <Stat label="Saved this year" value={fmtInr(items.filter(x => x.month.startsWith(year)).reduce((a, x) => a + x.amount, 0))} />
        <Stat label="Monthly goal" value={fmtInr(goal)} sub="Change in Settings" />
      </>}
      columns={[
        { header: 'Month', cell: r => <b>{fmtMonth(r.month)}</b> },
        { header: 'Amount', cell: r => fmtInr(r.amount), right: true },
        { header: 'Saved to', cell: r => r.savedTo },
        { header: 'Against goal', cell: r => <span className={toneOf(r.amount - goal)}>{fmtSigned(r.amount - goal)}</span>, right: true },
        { header: 'Notes', cell: r => <span className="muted">{r.notes}</span> }
      ]}
      fields={[
        { key: 'month', label: 'Month', type: 'month', required: true },
        { key: 'amount', label: 'Amount saved (₹)', type: 'number', required: true },
        { key: 'savedTo', label: 'Saved to', type: 'select', options: DESTINATIONS, required: true },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ]}
    />
  );
}
