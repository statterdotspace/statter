import './global.css';
import { QueryProvider } from './providers/query-provider';
import { Geist_Mono, Inter } from 'next/font/google';
import { cn } from '@/shared/lib/utils';
import { ThemeProvider } from './providers/theme-provider';
import { APP_METADATA } from '@/shared/config';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata = APP_METADATA;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn('antialiased', fontMono.variable, 'font-sans', inter.variable)}
      suppressHydrationWarning
    >
      <body>
        <QueryProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
