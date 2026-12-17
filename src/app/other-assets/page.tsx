'use client';
import { EntityPage } from '@/components/EntityPage';
import { Gain, Stat } from '@/components/ui';
import { OTHER_KINDS } from '@/lib/constants';
import { fmtInr } from '@/lib/format';
import { useStore } from '@/lib/store';
import type { OtherAsset } from '@/lib/types';

export default function OtherAssetsPage() {
  const { state } = useStore();
  const items = state.data.otherAssets;
  return (
    <EntityPage<OtherAsset>
      title="PPF, gold & other assets" subtitle="PPF, EPF, NPS, gold, property, crypto and anything else you own. Update the value when you check it."
      collection="otherAssets" items={items} addLabel="Add asset" sort={(a, b) => a.kind.localeCompare(b.kind)} defaults={() => ({ kind: 'PPF' })}
      cards={<><Stat label="Total value" value={fmtInr(items.reduce((a, x) => a + x.value, 0))} /><Stat label="Items" value={String(items.length)} /></>}
      columns={[
        { header: 'Asset', cell: a => <><b>{a.name}</b><div className="small muted">{a.kind}</div></> },
        { header: 'Invested', cell: a => (a.invested != null ? fmtInr(a.invested) : '—'), right: true },
        { header: 'Value', cell: a => <b>{fmtInr(a.value)}</b>, right: true },
        { header: 'Gain', right: true, cell: a => (a.invested != null ? <Gain value={a.value - a.invested} pct={a.invested > 0 ? (a.value - a.invested) / a.invested : undefined} /> : '—') }
      ]}
      fields={[
        { key: 'kind', label: 'Type', type: 'select', options: OTHER_KINDS, required: true },
        { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'e.g. PPF – SBI, 10 g gold coin' },
        { key: 'invested', label: 'Amount invested (₹), optional', type: 'number' },
        { key: 'value', label: 'Current value (₹)', type: 'number', required: true },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ]}
    />
  );
}
