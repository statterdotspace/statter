'use client';

import { Check } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@statter/ui/components/alert';
import {
  ActivateLicenseForm,
  DeactivateLicenseDialog,
  RefreshLicenseButton,
} from '@/features/license';
import { useDateFormatter } from '@/shared/lib/date';
import { StatusDot, type StatusDotMeta } from '@/shared/ui/list-meta';
import { SettingsRow, SettingsSection, SettingsSkeleton } from '@/shared/ui/settings-layout';
import { useLicenseSettings } from '../model/use-license-settings';

const EDITION_META: Record<'enterprise' | 'community', StatusDotMeta> = {
  enterprise: {
    label: 'Enterprise',
    dotClass: 'bg-primary',
    textClass: 'text-foreground',
  },
  community: {
    label: 'Community',
    dotClass: 'bg-muted-foreground/50',
    textClass: 'text-muted-foreground',
  },
};

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <SettingsRow label={label} align="end" className="py-2.5">
    <span className="text-right text-sm break-all text-foreground">{children}</span>
  </SettingsRow>
);

const LicenseSettings = () => {
  const {
    isLoading,
    isError,
    status,
    stateLabel,
    stateDescription,
    needsAttention,
    isLicensed,
    hasStoredLicense,
    features,
  } = useLicenseSettings();
  const format = useDateFormatter();

  if (isLoading) {
    return <SettingsSkeleton sections={[5, 1]} />;
  }

  if (isError || !status) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load the license</AlertTitle>
        <AlertDescription>Reload the page or try again in a moment.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-8 pb-4">
      <SettingsSection
        title={
          <>
            License
            <StatusDot meta={EDITION_META[isLicensed ? 'enterprise' : 'community']} />
          </>
        }
        description={needsAttention ? undefined : stateDescription}
        action={
          hasStoredLicense ? (
            <>
              <RefreshLicenseButton />
              <DeactivateLicenseDialog />
            </>
          ) : null
        }
      >
        {needsAttention ? (
          <div className="p-3">
            <Alert variant={status.state === 'grace' ? 'default' : 'destructive'}>
              <AlertTitle>{stateLabel}</AlertTitle>
              <AlertDescription>{stateDescription}</AlertDescription>
            </Alert>
          </div>
        ) : null}
        <Row label="Status">{stateLabel}</Row>
        {status.fingerprint ? <Row label="License ID">{status.fingerprint}</Row> : null}
        <Row label="Expires">{format.date(status.expiresAt, '—')}</Row>
        {status.graceEndsAt ? (
          <Row label="Grace period ends">{format.dateTime(status.graceEndsAt)}</Row>
        ) : null}
        <Row label="Last checked">{format.dateTime(status.lastValidatedAt, 'Never')}</Row>
        {status.lastValidationError ? (
          <Row label="Last check result">{status.lastValidationError.replace(/_/g, ' ')}</Row>
        ) : null}
        <Row label="Instance ID">
          <span className="font-mono text-xs">{status.instanceId}</span>
        </Row>
      </SettingsSection>

      {features.length > 0 ? (
        <SettingsSection title="Unlocked features">
          <ul className="grid gap-x-6 gap-y-1.5 px-3 py-3 text-sm sm:grid-cols-2">
            {features.map((feature) => (
              <li key={feature.key} className="flex items-start gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-primary" strokeWidth={2.5} />
                <span className="leading-snug text-foreground/90">{feature.label}</span>
              </li>
            ))}
          </ul>
        </SettingsSection>
      ) : null}

      <SettingsSection title={hasStoredLicense ? 'Replace the license' : 'Activate a license'}>
        <div className="px-3 py-4">
          <div className="max-w-xl">
            <ActivateLicenseForm />
          </div>
        </div>
      </SettingsSection>
    </div>
  );
};

export { LicenseSettings };
