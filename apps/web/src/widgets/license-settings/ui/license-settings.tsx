'use client';

import { Alert, AlertDescription, AlertTitle } from '@statter/ui/components/alert';
import { Badge } from '@statter/ui/components/badge';
import { Card, CardContent, CardHeader } from '@statter/ui/components/card';
import { Skeleton } from '@statter/ui/components/skeleton';
import {
  ActivateLicenseForm,
  DeactivateLicenseDialog,
  RefreshLicenseButton,
} from '@/features/license';
import { useDateFormatter } from '@/shared/lib/date';
import { useLicenseSettings } from '../model/use-license-settings';

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
    <dt className="text-sm text-muted-foreground">{label}</dt>
    <dd className="text-sm font-medium">{children}</dd>
  </div>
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
    return <Skeleton className="h-64 rounded-xl" />;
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
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-0 text-lg font-semibold">
          <span>License</span>
          <Badge variant={isLicensed ? 'default' : 'secondary'}>
            {isLicensed ? 'Enterprise' : 'Community'}
          </Badge>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {needsAttention ? (
            <Alert variant={status.state === 'grace' ? 'default' : 'destructive'}>
              <AlertTitle>{stateLabel}</AlertTitle>
              <AlertDescription>{stateDescription}</AlertDescription>
            </Alert>
          ) : (
            <p className="text-sm text-muted-foreground">{stateDescription}</p>
          )}

          <dl className="flex flex-col gap-2">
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
          </dl>

          {hasStoredLicense ? (
            <div className="flex flex-wrap gap-3">
              <RefreshLicenseButton />
              <DeactivateLicenseDialog />
            </div>
          ) : null}
        </CardContent>
      </Card>

      {features.length > 0 ? (
        <Card>
          <CardHeader className="pb-0 text-lg font-semibold">Unlocked features</CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 text-sm">
              {features.map((feature) => (
                <li key={feature.key}>{feature.label}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-0 text-lg font-semibold">
          {hasStoredLicense ? 'Replace the license' : 'Activate a license'}
        </CardHeader>
        <CardContent>
          <ActivateLicenseForm />
        </CardContent>
      </Card>
    </div>
  );
};

export { LicenseSettings };
