import './globals.css';
import type { Metadata } from 'next';
import { Geist_Mono, Inter } from 'next/font/google';
import { cn } from '@statter/ui/lib/utils';
import { QueryProvider } from './providers/query-provider';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Status',
  description: 'Live service status',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn('antialiased', fontMono.variable, 'font-sans', inter.variable)}>
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
