// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { X } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { integrationProviderMeta } from '@/proprietary/entities/integration';
import type { IntegrationConnection } from '@/proprietary/entities/integration';
import { EditorOnly, IntegrationScene } from '@/proprietary/features/integration';
import type { IntegrationReturnNotice } from '@/proprietary/features/integration';
import { cn } from '@/shared/lib/utils';

interface IntegrationReturnBannerProps {
  notice: IntegrationReturnNotice;
  /** The connection just made, while it has no target yet. */
  justConnected: IntegrationConnection | null;
  canWrite: boolean;
  onAddTarget: () => void;
  onDismiss: () => void;
}

/** What happened on the tracker's side, after it sent the browser back here. */
const IntegrationReturnBanner = ({
  notice,
  justConnected,
  canWrite,
  onAddTarget,
  onDismiss,
}: IntegrationReturnBannerProps) => {
  const isError = notice.kind === 'error';
  const provider = notice.kind === 'connected' ? notice.provider : null;
  const name = provider ? integrationProviderMeta[provider].shortName : 'The tracker';

  return (
    <section
      role={isError ? 'alert' : 'status'}
      className={cn(
        'relative flex items-center gap-4 overflow-hidden rounded-xl border bg-card pr-10',
        isError ? 'border-destructive/30' : 'border-emerald-500/30'
      )}
    >
      <IntegrationScene
        variant="connection"
        provider={provider}
        state={isError ? 'error' : 'connected'}
        className="hidden w-48 shrink-0 sm:block"
      />
      <div className="flex min-w-0 flex-col gap-1.5 py-4 pl-4 sm:pl-0">
        <p className="text-sm font-semibold text-foreground">
          {isError ? 'The connection was not finished' : `${name} is connected`}
        </p>
        <p className="text-xs text-muted-foreground">
          {notice.kind === 'error'
            ? `${notice.message} Your unfinished setup, if any, is listed below — continue or cancel it there.`
            : justConnected
              ? 'Next, pick where issues should go — a repository or project.'
              : 'You can add targets to it below.'}
        </p>
        {justConnected ? (
          <div>
            <EditorOnly allowed={canWrite}>
              <Button size="sm" disabled={!canWrite} onClick={onAddTarget}>
                Add a target
              </Button>
            </EditorOnly>
          </div>
        ) : null}
      </div>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Dismiss"
        className="absolute top-2 right-2 text-muted-foreground"
        onClick={onDismiss}
      >
        <X className="size-4" />
      </Button>
    </section>
  );
};

export { IntegrationReturnBanner };
