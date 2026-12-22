// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { integrationProviderMeta } from '@/proprietary/entities/integration';
import type { IntegrationProvider } from '@/proprietary/entities/integration';
import { cn } from '@/shared/lib/utils';

interface IntegrationProviderIconProps {
  provider: IntegrationProvider;
  className?: string;
  iconClassName?: string;
}

const IntegrationProviderIcon = ({
  provider,
  className,
  iconClassName,
}: IntegrationProviderIconProps) => {
  const Icon = integrationProviderMeta[provider].icon;

  return (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground',
        className
      )}
      aria-hidden="true"
    >
      <Icon className={cn('size-5', iconClassName)} />
    </span>
  );
};

export { IntegrationProviderIcon };
