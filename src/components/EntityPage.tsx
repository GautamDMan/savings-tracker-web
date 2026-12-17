'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { newId } from '@/lib/ids';
import { useStore } from '@/lib/store';
import type { Data } from '@/lib/types';
import { PageHead } from './ui';

export interface FieldCtx { values: Record<string, string>; set: (k: string, v: string) => void; setMany: (p: Record<string, string>) => void }
export interface Field {
  key: string; label: string;
  type: 'text' | 'number' | 'date' | 'month' | 'select' | 'textarea' | 'custom';
  options?: string[]; numeric?: boolean; required?: boolean; hint?: string; placeholder?: string;
  datalist?: string[]; wide?: boolean;
  keys?: string[];                         // custom fields: the value keys they write
  render?: (c: FieldCtx) => ReactNode;     // custom fields
}
export interface Column<T> { header: string; cell: (row: T) => ReactNode; right?: boolean }

interface Props<T extends { id: string }> {
  title: string; subtitle?: string; collection: keyof Data; items: T[]; columns: Column<T>[]; fields: Field[];
  defaults: () => Record<string, string>; addLabel: string; cards?: ReactNode; extra?: ReactNode;
  sort?: (a: T, b: T) => number; check?: (v: Record<string, string>) => string | null; empty?: string;
}

function build(fields: Field[], values: Record<string, string>) {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const keys = f.type === 'custom' ? f.keys ?? [] : [f.key];
    for (const k of keys) {
      const raw = (values[k] ?? '').trim();
      out[k] = raw === '' ? undefined : f.type === 'number' || f.numeric ? Number(raw) : raw;
    }
  }
  return out;
}

function validate(fields: Field[], values: Record<string, string>): string | null {
  for (const f of fields) {
    if (f.type === 'custom') continue;
    const raw = (values[f.key] ?? '').trim();
    if (!raw) { if (f.required) return `${f.label} is required.`; continue; }
    if (f.type === 'number' || f.numeric) {
      const n = Number(raw);
      if (!Number.isFinite(n)) return `${f.label} must be a number.`;
      if (n < 0) return `${f.label} cannot be negative.`;
    }
  }
  return null;
}

export function EntityPage<T extends { id: string }>(p: Props<T>) {
  const { upsert, remove } = useStore();
  const [editing, setEditing] = useState<{ item: T | null; values: Record<string, string> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current; if (!d) return;
    if (editing && !d.open) d.showModal();
    if (!editing && d.open) d.close();
  }, [editing]);

  const rows = p.sort ? [...p.items].sort(p.sort) : p.items;

  function open(item: T | null) {
    const values: Record<string, string> = item ? {} : p.defaults();
    if (item) {
      const rec = item as unknown as Record<string, unknown>;
      for (const f of p.fields) for (const k of f.type === 'custom' ? f.keys ?? [] : [f.key]) values[k] = rec[k] == null ? '' : String(rec[k]);
    }
    setError(null);
    setEditing({ item, values });
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const msg = validate(p.fields, editing.values) ?? p.check?.(editing.values) ?? null;
    if (msg) { setError(msg); return; }
    const built = build(p.fields, editing.values);
    upsert(p.collection, { ...(editing.item ?? {}), ...built, id: editing.item?.id ?? newId() } as never);
    setEditing(null);
  }

  const ctx: FieldCtx | null = editing && {
    values: editing.values,
    set: (k, v) => setEditing(s => s && { ...s, values: { ...s.values, [k]: v } }),
    setMany: patch => setEditing(s => s && { ...s, values: { ...s.values, ...patch } })
  };

  return (
    <>
      <PageHead title={p.title} subtitle={p.subtitle}>
        <button className="btn primary" onClick={() => open(null)}>＋ {p.addLabel}</button>
      </PageHead>
      {p.cards && <div className="cards">{p.cards}</div>}
      {p.extra}
      <div className="card tablewrap">
        {rows.length === 0 ? <p className="muted empty">{p.empty ?? 'Nothing here yet. Use the button above to add your first entry.'}</p> : (
          <table>
            <thead><tr>{p.columns.map(c => <th key={c.header} className={c.right ? 'r' : ''}>{c.header}</th>)}<th /></tr></thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.id}>
                  {p.columns.map(c => <td key={c.header} className={c.right ? 'r' : ''}>{c.cell(row)}</td>)}
                  <td className="actions">
                    <button className="btn small" onClick={() => open(row)}>Edit</button>
                    <button className="btn small danger" onClick={() => { if (confirm('Delete this entry?')) remove(p.collection, row.id); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <dialog ref={dialog} onClose={() => setEditing(null)}>
        {editing && ctx && (
          <form onSubmit={save}>
            <h2>{editing.item ? 'Edit' : 'Add'} — {p.title}</h2>
            <div className="formgrid">
              {p.fields.map(f => {
                const Tag = f.type === 'custom' ? 'div' : 'label'; // custom fields contain their own labels
                return (
                <Tag key={f.key} className={`field ${f.wide || f.type === 'textarea' || f.type === 'custom' ? 'wide' : ''}`}>
                  <span>{f.label}{f.required && ' *'}</span>
                  {f.type === 'custom' ? f.render?.(ctx)
                    : f.type === 'select' ? (
                      <select value={editing.values[f.key] ?? ''} onChange={e => ctx.set(f.key, e.target.value)}>
                        {!f.required && <option value="">—</option>}
                        {f.options?.map(o => <option key={o}>{o}</option>)}
                      </select>
                    ) : f.type === 'textarea' ? (
                      <textarea rows={2} value={editing.values[f.key] ?? ''} onChange={e => ctx.set(f.key, e.target.value)} />
                    ) : (
                      <input type={f.type === 'number' ? 'number' : f.type} step={f.type === 'number' ? 'any' : undefined} min={f.type === 'number' ? 0 : undefined}
                        list={f.datalist ? `dl-${f.key}` : undefined} placeholder={f.placeholder} value={editing.values[f.key] ?? ''}
                        onChange={e => ctx.set(f.key, e.target.value)} />
                    )}
                  {f.datalist && <datalist id={`dl-${f.key}`}>{f.datalist.map(o => <option key={o} value={o} />)}</datalist>}
                  {f.hint && <small className="muted">{f.hint}</small>}
                </Tag>
              );})}
            </div>
            {error && <p className="bad" role="alert">{error}</p>}
            <div className="dialogfoot">
              <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn primary">Save</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
