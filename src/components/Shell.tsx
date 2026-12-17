'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { timeAgo } from '@/lib/format';
import { useLive } from '@/lib/live';
import { useStore } from '@/lib/store';

const NAV = [
  { href: '/', label: 'Dashboard', icon: '📊' },
  { href: '/savings', label: 'Monthly savings', icon: '🗓️' },
  { href: '/deposits', label: 'Bank & deposits', icon: '🏦' },
  { href: '/stocks', label: 'Stocks', icon: '📈' },
  { href: '/mutual-funds', label: 'Mutual funds', icon: '🧺' },
  { href: '/other-assets', label: 'PPF, gold & other', icon: '🪙' },
  { href: '/liabilities', label: 'Loans & liabilities', icon: '💳' },
  { href: '/settings', label: 'Settings & backup', icon: '⚙️' }
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { ready } = useStore();
  const { cache, status, refresh, hasHoldings } = useLive();
  const problem = status.stocksError || status.fundsError;

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">💰 Savings Tracker</div>
        <nav>
          {NAV.map(n => (
            <Link key={n.href} href={n.href} className={path === n.href ? 'active' : ''}>
              <span aria-hidden>{n.icon}</span> {n.label}
            </Link>
          ))}
        </nav>
        {hasHoldings && (
          <div className="live">
            <div className={`dot ${status.loading ? 'busy' : problem ? 'warn' : cache.fetchedAt ? 'ok' : ''}`} />
            <div>
              <strong>{status.loading ? 'Updating…' : cache.fetchedAt ? 'Live prices' : 'No prices yet'}</strong>
              <div className="muted small">{cache.fetchedAt ? `Updated ${timeAgo(cache.fetchedAt)}` : 'Not fetched'}</div>
              {problem && <div className="small warn-text">{status.stocksError ?? status.fundsError}</div>}
            </div>
            <button className="btn small" onClick={() => void refresh()} disabled={status.loading} title="Refresh prices now">↻</button>
          </div>
        )}
      </aside>
      <main className="main">{ready ? children : <p className="muted">Loading…</p>}</main>
    </div>
  );
}
