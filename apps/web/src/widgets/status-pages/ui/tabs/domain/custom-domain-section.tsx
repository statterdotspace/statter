'use client';

import {
  PlanGate,
  upgradeHint,
  useCustomDomain,
  useStatusPageCapabilities,
} from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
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
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">Custom domain</CardTitle>
          <CardDescription>
            Serve this page from your own hostname. TLS certificates are issued and renewed for you
            once the domain verifies.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <form className="flex gap-2" onSubmit={domain.handleSubmit}>
            <Input
              placeholder="status.example.com"
              disabled={!canUseCustomDomain}
              {...domain.form.register('customDomain')}
            />
            <Button type="submit" disabled={!canUseCustomDomain || domain.isSaving}>
              {domain.isSaving ? 'Saving...' : 'Save'}
            </Button>
          </form>
          {domain.form.formState.errors.customDomain ? (
            <p className="text-destructive text-xs">
              {domain.form.formState.errors.customDomain.message}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            <span className="text-muted-foreground text-xs">{copy.hint}</span>
          </div>

          {domain.statusPage?.domainError && status !== 'active' ? (
            <p className="text-muted-foreground rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
              {domain.statusPage.domainError}
            </p>
          ) : null}

          {domain.statusPage?.customDomain ? (
            <div className="flex gap-2">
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
        </CardContent>
      </Card>
    </PlanGate>
  );
};

export { CustomDomainSection };
