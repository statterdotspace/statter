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
import { pluralize } from '@/proprietary/entities/integration';
import type { IntegrationConnection } from '@/proprietary/entities/integration';

interface DisconnectIntegrationDialogProps {
  isOpen: boolean;
  connection: IntegrationConnection | null;
  targetCount: number;
  ruleCount: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}

const DisconnectIntegrationDialog = ({
  isOpen,
  connection,
  targetCount,
  ruleCount,
  onOpenChange,
  onConfirm,
  isSubmitting,
}: DisconnectIntegrationDialogProps) => {
  const isGithub = connection?.authVariant === 'github_app';

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {connection?.name ?? 'issue tracker'}?</AlertDialogTitle>
          <AlertDialogDescription render={<div />}>
            <ul className="list-disc space-y-1 pl-4 text-left">
              <li>
                Statter forgets its credentials and{' '}
                {targetCount ? pluralize(targetCount, 'target') : 'its targets'}; anything still
                waiting to be sent is dropped.
              </li>
              {ruleCount ? (
                <li>
                  {pluralize(ruleCount, 'routing rule')} stop filing issues here — their other
                  channels keep working.
                </li>
              ) : null}
              <li>Issues already filed stay in the tracker and stay linked to their incidents.</li>
              <li>
                {isGithub
                  ? `The GitHub App ${connection?.appSlug ?? ''} stays in your GitHub account — remove it under Settings → Developer settings → GitHub Apps.`
                  : 'The OAuth application stays in your GitLab account — remove it under Preferences → Applications. Project webhooks Statter registered are removed.'}
              </li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isSubmitting}>
            {isSubmitting ? 'Disconnecting…' : 'Disconnect'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export { DisconnectIntegrationDialog };
