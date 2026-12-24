'use client';

import Link from 'next/link';
import { Copy, RefreshCw } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { usePendingVerificationsCard } from '../model/use-pending-verifications-card';

const PendingVerificationsCard = () => {
  const { isVisible, settingsHref, items, isLoading, isRefreshing, refresh, copyCode } =
    usePendingVerificationsCard();

  if (!isVisible) return null;

  return (
    <section className="mb-6 rounded-lg border p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium">Pending verifications</h2>
          <p className="text-xs text-muted-foreground">
            Outgoing email is not configured, so give each person their code yourself.{' '}
            <Link href={settingsHref} className="underline underline-offset-2">
              Configure email
            </Link>
          </p>
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Refresh"
          onClick={() => void refresh()}
          disabled={isRefreshing}
        >
          <RefreshCw className="size-4" />
        </Button>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {isLoading ? 'Loading...' : 'No pending registrations'}
        </p>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.email} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate text-sm">{item.email}</span>
              <span className="flex shrink-0 items-center gap-2">
                <code className="font-mono text-sm tracking-widest">{item.code}</code>
                <span className="w-10 text-right text-xs text-muted-foreground">
                  {item.remaining}
                </span>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Copy code for ${item.email}`}
                  onClick={() => void copyCode(item.code)}
                >
                  <Copy className="size-4" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export { PendingVerificationsCard };
