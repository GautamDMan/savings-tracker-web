import { newId } from './ids';
import type { AppState, BackupFile, Data, Settings } from './types';

export const BACKUP_VERSION = 1;
export const KEYS: (keyof Data)[] = ['savings', 'deposits', 'stocks', 'funds', 'otherAssets', 'liabilities'];

export const defaultSettings = (): Settings => ({ monthlyGoal: 20000, defaultCompounding: 4, theme: 'system', autoRefreshMinutes: 5 });
export const emptyData = (): Data => ({ savings: [], deposits: [], stocks: [], funds: [], otherAssets: [], liabilities: [] });
export const defaultState = (): AppState => ({ settings: defaultSettings(), data: emptyData() });

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);

function sanitizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);
  return {
    monthlyGoal: num(raw.monthlyGoal, d.monthlyGoal),
    defaultCompounding: [1, 2, 4, 12].includes(raw.defaultCompounding as number) ? (raw.defaultCompounding as number) : d.defaultCompounding,
    theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : 'system',
    autoRefreshMinutes: num(raw.autoRefreshMinutes, d.autoRefreshMinutes)
  };
}

function sanitizeData(raw: unknown): Data {
  const out = emptyData();
  if (!isObj(raw)) return out;
  for (const k of KEYS) {
    const list = raw[k];
    if (!Array.isArray(list)) continue;
    (out[k] as unknown[]) = list.filter(isObj).map(o => ({ ...o, id: typeof o.id === 'string' && o.id ? o.id : newId() }));
  }
  return out;
}

/** Tolerant loader for whatever is in localStorage. */
export function normalizeState(raw: unknown): AppState {
  if (!isObj(raw)) return defaultState();
  return { settings: sanitizeSettings(raw.settings), data: sanitizeData(raw.data) };
}

export function makeBackup(state: AppState, opts: { settings: boolean; data: boolean }): BackupFile {
  return {
    app: 'SavingsTracker', version: BACKUP_VERSION, exportedAt: new Date().toISOString(),
    ...(opts.settings ? { settings: state.settings } : {}),
    ...(opts.data ? { data: state.data } : {})
  };
}

/** Applies a backup file's text to the state. Throws an Error with a friendly message if the file is unusable. */
export function applyBackup(state: AppState, text: string, opts: { merge: boolean; settings: boolean; data: boolean }) {
  let b: unknown;
  try { b = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  if (!isObj(b) || b.app !== 'SavingsTracker') throw new Error('This is not a Savings Tracker backup file.');
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION) throw new Error('This backup was made by a newer version of the app.');

  const next: AppState = structuredClone(state);
  const parts: string[] = [];
  if (opts.settings && b.settings) { next.settings = sanitizeSettings(b.settings); parts.push('settings'); }
  if (opts.data && b.data) {
    const incoming = sanitizeData(b.data);
    let count = 0;
    for (const k of KEYS) {
      const inc = incoming[k] as { id: string }[];
      count += inc.length;
      if (opts.merge) {
        const cur = next.data[k] as unknown as { id: string }[];
        for (const item of inc) {
          const i = cur.findIndex(x => x.id === item.id);
          if (i >= 0) cur[i] = item; else cur.push(item);
        }
      } else (next.data[k] as unknown[]) = inc;
    }
    parts.push(`${count} record${count === 1 ? '' : 's'}`);
  }
  return {
    state: next,
    message: parts.length ? `Imported ${parts.join(' and ')}.` : 'Nothing was imported: the file does not contain the parts you selected.'
  };
}
