import { DialogTitle } from '@statter/ui/components/dialog';
import type { IntegrationProvider } from '@/entities/integration';
import { IntegrationProviderIcon } from './integration-provider-icon';

interface ProviderDialogTitleProps {
  provider: IntegrationProvider | null;
  children: React.ReactNode;
}

const ProviderDialogTitle = ({ provider, children }: ProviderDialogTitleProps) => (
  <DialogTitle className="flex items-center gap-3">
    {provider ? <IntegrationProviderIcon provider={provider} className="size-9" /> : null}
    {children}
  </DialogTitle>
);

export { ProviderDialogTitle };
