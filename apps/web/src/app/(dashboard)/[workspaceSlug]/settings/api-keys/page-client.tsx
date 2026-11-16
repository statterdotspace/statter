'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { KeyRound, Plus } from 'lucide-react';
import { Button, buttonVariants } from '@statter/ui/components/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { useApiKeyCapabilities, useApiKeys } from '@/entities/api-key';
import type { CreatedApiKey } from '@/entities/api-key';
import {
  CreateApiKeyDialog,
  DeleteApiKeyDialog,
  EditApiKeyDialog,
  RevokeApiKeyDialog,
  useDeleteApiKey,
  useEditApiKey,
  useRevokeApiKey,
} from '@/features/api-key';
import { PageContainer, PageContent } from '@/shared/ui/page-wrapper';
import { ApiKeyList, ApiKeyTokenDialog } from '@/widgets/api-keys';

const SettingsApiKeysPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const apiKeysQuery = useApiKeys();
  const capabilitiesQuery = useApiKeyCapabilities();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreatedApiKey | null>(null);

  const editApiKey = useEditApiKey();
  const revokeApiKey = useRevokeApiKey();
  const deleteApiKey = useDeleteApiKey();

  const capabilities = capabilitiesQuery.data ?? null;
  const hasApiAccess = (capabilities?.maxKeys ?? 0) > 0;
  const isQuotaReached = capabilities ? capabilities.used >= capabilities.maxKeys : false;

  return (
    <PageContainer>
      <PageContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3/4">
            <h3 className="font-semibold">API keys</h3>
            <p className="mt-1 text-sm text-neutral-500">
              Tokens that authenticate the CLI, CI pipelines, inbound webhooks and heartbeat pings.
              Each key is scoped, so it can do only the job it was minted for.
            </p>
          </div>

          {hasApiAccess ? (
            <div className="flex flex-col items-end">
              <Button
                size="lg"
                className="gap-2"
                disabled={isQuotaReached}
                onClick={() => setIsCreateOpen(true)}
              >
                <Plus className="size-4" />
                Create key
              </Button>
              {capabilities ? (
                <p className="mt-1 px-2 text-xs text-neutral-500">
                  {capabilities.used} of {capabilities.maxKeys} keys used
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {hasApiAccess ? (
          <ApiKeyList
            apiKeys={apiKeysQuery.data ?? []}
            isLoading={apiKeysQuery.isLoading || capabilitiesQuery.isLoading}
            onEdit={editApiKey.openForEdit}
            onRevoke={revokeApiKey.openForRevoke}
            onDelete={deleteApiKey.openForDelete}
          />
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <KeyRound className="size-5" />
              </EmptyMedia>
              <EmptyTitle>API access is a Business feature</EmptyTitle>
              <EmptyDescription>
                Upgrade to create scoped keys for the CLI, CI pipelines, inbound webhooks and
                heartbeat pings.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                href={`/${params.workspaceSlug}/settings/billing`}
                className={buttonVariants({ size: 'lg' })}
              >
                View plans
              </Link>
            </EmptyContent>
          </Empty>
        )}
      </PageContent>

      <CreateApiKeyDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onCreated={setCreatedKey}
      />
      <ApiKeyTokenDialog
        apiKey={createdKey}
        onOpenChange={(open) => {
          if (!open) setCreatedKey(null);
        }}
      />
      <EditApiKeyDialog
        open={editApiKey.isOpen}
        onOpenChange={editApiKey.handleOpenChange}
        form={editApiKey.form}
        onSubmit={editApiKey.submit}
        isSubmitting={editApiKey.isSubmitting}
      />
      <RevokeApiKeyDialog
        isOpen={revokeApiKey.isOpen}
        apiKey={revokeApiKey.apiKey}
        onOpenChange={revokeApiKey.handleOpenChange}
        onConfirm={revokeApiKey.handleConfirm}
        isSubmitting={revokeApiKey.isSubmitting}
      />
      <DeleteApiKeyDialog
        isOpen={deleteApiKey.isOpen}
        apiKey={deleteApiKey.apiKey}
        onOpenChange={deleteApiKey.handleOpenChange}
        onConfirm={deleteApiKey.handleConfirm}
        isSubmitting={deleteApiKey.isSubmitting}
      />
    </PageContainer>
  );
};

export { SettingsApiKeysPageClient };
