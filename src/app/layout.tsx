import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/Providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Savings Tracker',
  description: 'Track savings, deposits, stocks and mutual funds with live prices.'
};

// Applies the saved theme before first paint so there is no light/dark flash.
const themeScript = `try{var s=JSON.parse(localStorage.getItem('savings-tracker:v1')||'{}');var t=s.settings&&s.settings.theme;if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
