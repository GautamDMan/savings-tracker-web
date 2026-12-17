'use client';
import type { ReactNode } from 'react';
import { LiveProvider } from '@/lib/live';
import { StoreProvider } from '@/lib/store';
import { Shell } from './Shell';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <LiveProvider>
        <Shell>{children}</Shell>
      </LiveProvider>
    </StoreProvider>
  );
}
