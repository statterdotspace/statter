import './global.css';
import { connection } from 'next/server';
import { QueryProvider } from './providers/query-provider';
import { Geist_Mono, Inter } from 'next/font/google';
import { cn } from '@/shared/lib/utils';
import { ThemeProvider } from './providers/theme-provider';
import { APP_METADATA } from '@/shared/config';
import { getServerDeploymentMode } from '@/shared/config';
import { DeploymentModeProvider } from '@/entities/instance';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

const fontMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata = APP_METADATA;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // DEPLOYMENT_MODE is a runtime variable: opt out of prerendering, or the build's value is frozen in.
  await connection();
  const deploymentMode = getServerDeploymentMode();

  return (
    <html
      lang="en"
      className={cn('antialiased', fontMono.variable, 'font-sans', inter.variable)}
      suppressHydrationWarning
    >
      <body>
        <DeploymentModeProvider deploymentMode={deploymentMode}>
          <QueryProvider>
            <ThemeProvider>{children}</ThemeProvider>
          </QueryProvider>
        </DeploymentModeProvider>
      </body>
    </html>
  );
}
