'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defaultState, normalizeState } from './backup';
import type { AppState, Data, Settings } from './types';

const KEY = 'savings-tracker:v1';

interface Store {
  state: AppState;
  ready: boolean;
  upsert: <K extends keyof Data>(key: K, item: Data[K][number]) => void;
  remove: (key: keyof Data, id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  replaceState: (s: AppState) => void;
  reset: () => void;
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(defaultState);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setState(normalizeState(JSON.parse(raw))); } catch { /* ignore corrupt data */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  }, [state, ready]);

  useEffect(() => {
    const t = state.settings.theme;
    if (t === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [state.settings.theme]);

  const upsert = useCallback<Store['upsert']>((key, item) => {
    setState(s => {
      const list = s.data[key] as unknown as { id: string }[];
      const it = item as unknown as { id: string };
      const next = list.some(x => x.id === it.id) ? list.map(x => (x.id === it.id ? it : x)) : [...list, it];
      return { ...s, data: { ...s.data, [key]: next } };
    });
  }, []);
  const remove = useCallback((key: keyof Data, id: string) => {
    setState(s => ({ ...s, data: { ...s.data, [key]: (s.data[key] as unknown as { id: string }[]).filter(x => x.id !== id) } }));
  }, []);
  const setSettings = useCallback((patch: Partial<Settings>) => setState(s => ({ ...s, settings: { ...s.settings, ...patch } })), []);
  const replaceState = useCallback((s: AppState) => setState(s), []);
  const reset = useCallback(() => setState(defaultState()), []);

  const value = useMemo(() => ({ state, ready, upsert, remove, setSettings, replaceState, reset }), [state, ready, upsert, remove, setSettings, replaceState, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be used inside <StoreProvider>');
  return c;
}
