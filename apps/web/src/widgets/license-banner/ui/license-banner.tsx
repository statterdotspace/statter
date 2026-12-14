'use client';

import Link from 'next/link';
import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@statter/ui/components/alert';
import { Button } from '@statter/ui/components/button';
import { useLicenseBanner } from '../model/use-license-banner';

interface LicenseBannerProps {
  workspaceSlug: string;
  isAdmin: boolean;
}

const ICONS = { info: Info, warning: AlertTriangle, error: AlertCircle } as const;

const LicenseBanner = ({ workspaceSlug, isAdmin }: LicenseBannerProps) => {
  const { banner, dismiss } = useLicenseBanner(isAdmin);
  if (!banner) return null;

  const Icon = ICONS[banner.severity];

  return (
    <div className="relative z-10 px-4 pt-3">
      <Alert variant={banner.severity === 'error' ? 'destructive' : 'default'} className="pr-24">
        <Icon />
        <AlertTitle>{banner.title}</AlertTitle>
        <AlertDescription>
          {banner.description}{' '}
          <Link href={`/${workspaceSlug}/settings/license`}>{banner.actionLabel}</Link>
        </AlertDescription>
        <AlertAction>
          <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={dismiss}>
            <X />
          </Button>
        </AlertAction>
      </Alert>
    </div>
  );
};

export { LicenseBanner };
