'use client';

import {
  PlanGate,
  upgradeHint,
  useCustomDomain,
  useStatusPageCapabilities,
} from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Button } from '@statter/ui/components/button';
import { Input } from '@statter/ui/components/input';
import { RefreshCw, Trash2 } from 'lucide-react';
import { STATUS_COPY } from './constants';
import { StatusBadge } from './status-badge';

interface CustomDomainSectionProps {
  domain: ReturnType<typeof useCustomDomain>;
  capabilities: ReturnType<typeof useStatusPageCapabilities>['capabilities'];
}

const CustomDomainSection = ({ domain, capabilities }: CustomDomainSectionProps) => {
  const canUseCustomDomain = capabilities?.customDomain ?? false;
  const status = domain.statusPage?.domainStatus ?? 'none';
  const copy = STATUS_COPY[status];
  return (
    <PlanGate
      plan={upgradeHint(capabilities, 'customDomain')}
      title="Custom domain"
      description="Publish your status page on your own domain with managed TLS certificates."
    >
      <SettingsSection
        title="Custom domain"
        description="Serve this page from your own hostname. TLS certificates are issued and renewed for you once the domain verifies."
      >
        <SettingsRow
          label="Hostname"
          htmlFor="domain-hostname"
          error={domain.form.formState.errors.customDomain?.message}
        >
          <form className="flex gap-2" onSubmit={domain.handleSubmit}>
            <Input
              id="domain-hostname"
              placeholder="status.example.com"
              disabled={!canUseCustomDomain}
              {...domain.form.register('customDomain')}
            />
            <Button type="submit" disabled={!canUseCustomDomain || domain.isSaving}>
              {domain.isSaving ? 'Saving...' : 'Save'}
            </Button>
          </form>
        </SettingsRow>

        <SettingsRow label="Status" description={copy.hint} align="end">
          <StatusBadge status={status} />
        </SettingsRow>

        {domain.statusPage?.domainError && status !== 'active' ? (
          <p className="bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            {domain.statusPage.domainError}
          </p>
        ) : null}

        {domain.statusPage?.customDomain ? (
          <div className="flex flex-wrap gap-2 px-3 py-2.5">
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => domain.verify()}
              disabled={domain.isVerifying}
            >
              <RefreshCw className="size-4" />
              {domain.isVerifying ? 'Checking...' : 'Check DNS now'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive gap-2"
              onClick={() => domain.removeDomain()}
              disabled={domain.isRemoving}
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          </div>
        ) : null}
      </SettingsSection>
    </PlanGate>
  );
};

export { CustomDomainSection };
