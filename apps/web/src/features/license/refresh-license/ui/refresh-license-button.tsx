'use client';

import { Button } from '@statter/ui/components/button';
import { useRefreshLicense } from '../model/use-refresh-license';

const RefreshLicenseButton = () => {
  const { refresh, isRefreshing } = useRefreshLicense();

  return (
    <Button type="button" variant="outline" onClick={refresh} disabled={isRefreshing}>
      {isRefreshing ? 'Checking...' : 'Check now'}
    </Button>
  );
};

export { RefreshLicenseButton };
