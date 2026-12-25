'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { UpgradeLink, useDeploymentMode } from '@/entities/instance';
import { KeyRound, Plus, ShieldCheck, Link2, Lock } from 'lucide-react';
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
import { DOCS } from '@/shared/config';
import {
  DocLink,
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageTitle,
} from '@/shared/ui/page-wrapper';
import { ApiKeyList, ApiKeyTokenDialog } from '@/widgets/api-keys';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

const ApiKeysPageClient = () => {
  const params = useParams<{ workspaceSlug: string }>();
  const { isCloud } = useDeploymentMode();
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
      <PageHeader>
        <PageTitle>API keys</PageTitle>
        {hasApiAccess ? (
          <div className="flex items-center gap-3">
            {capabilities ? (
              <p className="text-xs text-neutral-500">
                {capabilities.used} of {capabilities.maxKeys} keys used
              </p>
            ) : null}
            <Button
              size="lg"
              className="gap-2"
              disabled={isQuotaReached}
              onClick={() => setIsCreateOpen(true)}
            >
              <Plus className="size-4" />
              Create key
            </Button>
          </div>
        ) : null}
      </PageHeader>
      <PageContent className="flex flex-col gap-4">
        <PageDescription>
          A key lets a script, a CI job or an{' '}
          <DocLink href={DOCS.WEBHOOKS}>inbound webhook</DocLink> act on this workspace. It carries
          only the scopes you grant it, and the token is shown once — right after you create it.
        </PageDescription>

        {capabilitiesQuery.isLoading || hasApiAccess ? (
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
              <EmptyMedia>
                <EmptyIllustration icon={KeyRound} accents={[ShieldCheck, Link2, Lock]} />
              </EmptyMedia>
              <EmptyTitle>
                {isCloud
                  ? 'API access is a Business feature'
                  : 'API access needs an Enterprise license'}
              </EmptyTitle>
              <EmptyDescription>
                {isCloud ? 'Upgrade' : 'Activate a license'} to create scoped keys for the CLI, CI
                pipelines, inbound webhooks and heartbeat pings.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <UpgradeLink
                workspaceSlug={params.workspaceSlug}
                className={buttonVariants({ size: 'lg' })}
              >
                {isCloud ? 'View plans' : 'Enter license'}
              </UpgradeLink>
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

export { ApiKeysPageClient };
