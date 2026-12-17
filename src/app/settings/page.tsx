'use client';
import { useRef, useState } from 'react';
import { PageHead } from '@/components/ui';
import { applyBackup, makeBackup } from '@/lib/backup';
import { COMPOUNDING } from '@/lib/constants';
import { useLive } from '@/lib/live';
import { useStore } from '@/lib/store';

export default function SettingsPage() {
  const { state, setSettings, replaceState, reset } = useStore();
  const { refresh } = useLive();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [expCfg, setExpCfg] = useState(true), [expData, setExpData] = useState(true);
  const [impCfg, setImpCfg] = useState(true), [impData, setImpData] = useState(true);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const file = useRef<HTMLInputElement>(null);

  function exportBackup() {
    if (!expCfg && !expData) { setMsg({ ok: false, text: 'Tick at least one thing to export.' }); return; }
    const blob = new Blob([JSON.stringify(makeBackup(state, { settings: expCfg, data: expData }), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `SavingsTracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(a.href);
    setMsg({ ok: true, text: 'Backup downloaded.' });
  }

  async function importBackup(f: File | undefined) {
    if (!f) return;
    try {
      if (!impCfg && !impData) throw new Error('Tick at least one thing to import.');
      if (mode === 'replace' && impData && !confirm('Replace your current data with the backup? This cannot be undone (export a backup first if unsure).')) return;
      const r = applyBackup(state, await f.text(), { merge: mode === 'merge', settings: impCfg, data: impData });
      replaceState(r.state);
      setMsg({ ok: true, text: r.message });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'Import failed.' }); }
    if (file.current) file.current.value = '';
  }

  return (
    <>
      <PageHead title="Settings & backup" />
      {msg && <p className={`card callout ${msg.ok ? 'good' : 'bad'}`} role="status">{msg.text}</p>}

      <section className="card">
        <h2>Preferences</h2>
        <div className="formgrid">
          <label className="field"><span>Monthly savings goal (₹)</span>
            <input type="number" min={0} value={state.settings.monthlyGoal} onChange={e => setSettings({ monthlyGoal: Math.max(0, Number(e.target.value) || 0) })} /></label>
          <label className="field"><span>Default FD compounding per year</span>
            <select value={state.settings.defaultCompounding} onChange={e => setSettings({ defaultCompounding: Number(e.target.value) })}>{COMPOUNDING.map(c => <option key={c}>{c}</option>)}</select></label>
          <label className="field"><span>Theme</span>
            <select value={state.settings.theme} onChange={e => setSettings({ theme: e.target.value as 'system' | 'light' | 'dark' })}>
              <option value="system">Match system</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
          <label className="field"><span>Refresh live prices</span>
            <select value={state.settings.autoRefreshMinutes} onChange={e => setSettings({ autoRefreshMinutes: Number(e.target.value) })}>
              <option value={0}>Manually only</option><option value={1}>Every minute</option><option value={5}>Every 5 minutes</option><option value={15}>Every 15 minutes</option><option value={60}>Every hour</option></select></label>
        </div>
        <p><button className="btn" onClick={() => void refresh()}>↻ Refresh prices now</button></p>
        <p className="muted small">Stock prices: Yahoo Finance (NSE/BSE, about 15 min delayed). Mutual fund NAVs: AMFI. Only stock symbols and fund codes are sent to the server, never your amounts.</p>
      </section>

      <section className="card">
        <h2>Export</h2>
        <p className="muted">Download a backup file you can keep, move to another browser, or import later.</p>
        <label className="check"><input type="checkbox" checked={expCfg} onChange={e => setExpCfg(e.target.checked)} /> Settings (goal, compounding, theme, refresh)</label>
        <label className="check"><input type="checkbox" checked={expData} onChange={e => setExpData(e.target.checked)} /> Data (savings, deposits, stocks, funds, other assets, loans)</label>
        <p><button className="btn primary" onClick={exportBackup}>⬇ Export backup</button></p>
      </section>

      <section className="card">
        <h2>Import</h2>
        <p className="muted">Load a backup made by this app.</p>
        <label className="check"><input type="radio" checked={mode === 'merge'} onChange={() => setMode('merge')} /> Merge: add new records and update matching ones</label>
        <label className="check"><input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} /> Replace: overwrite my current data</label>
        <label className="check"><input type="checkbox" checked={impCfg} onChange={e => setImpCfg(e.target.checked)} /> Import settings</label>
        <label className="check"><input type="checkbox" checked={impData} onChange={e => setImpData(e.target.checked)} /> Import data</label>
        <p><input ref={file} type="file" accept="application/json,.json" onChange={e => void importBackup(e.target.files?.[0])} /></p>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="muted">Everything is stored in this browser (localStorage). Clearing site data removes it, so export a backup now and then.</p>
        <button className="btn danger" onClick={() => { if (confirm('Delete ALL data and reset settings?')) { reset(); setMsg({ ok: true, text: 'All data deleted.' }); } }}>Delete all data…</button>
      </section>
    </>
  );
}
