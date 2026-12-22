// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@statter/ui/components/alert-dialog';
import type { IntegrationConnection } from '@/proprietary/entities/integration';

interface DisconnectIntegrationDialogProps {
  isOpen: boolean;
  connection: IntegrationConnection | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}

const DisconnectIntegrationDialog = ({
  isOpen,
  connection,
  onOpenChange,
  onConfirm,
  isSubmitting,
}: DisconnectIntegrationDialogProps) => (
  <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Disconnect {connection?.name ?? 'issue tracker'}?</AlertDialogTitle>
        <AlertDialogDescription>
          The stored credentials, its targets and anything still waiting to be sent are deleted, and
          routing rules stop filing issues there. Links between past incidents and their issues are
          kept.
          {connection?.authVariant === 'github_app'
            ? ` The GitHub App ${connection.appSlug ?? ''} stays in your GitHub account — remove it under Settings → Developer settings → GitHub Apps.`
            : ' The OAuth application stays in your GitLab account — remove it under Preferences → Applications. Project webhooks Statter registered are removed.'}
        </AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>
        <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isSubmitting}>
          {isSubmitting ? 'Disconnecting...' : 'Disconnect'}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

export { DisconnectIntegrationDialog };
