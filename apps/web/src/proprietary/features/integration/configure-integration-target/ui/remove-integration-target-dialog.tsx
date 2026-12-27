// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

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
import type { IntegrationTarget } from '@/proprietary/entities/integration';

interface RemoveIntegrationTargetDialogProps {
  target: IntegrationTarget | null;
  ruleCount: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isPending: boolean;
}

/** "Remove X?" with what it breaks spelled out — the target and its place in routing rules. */
const RemoveIntegrationTargetDialog = ({
  target,
  ruleCount,
  onOpenChange,
  onConfirm,
  isPending,
}: RemoveIntegrationTargetDialogProps) => (
  <AlertDialog open={Boolean(target)} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Remove {target?.name ?? 'target'}?</AlertDialogTitle>
        <AlertDialogDescription>
          New incidents stop being filed into {target?.containerName ?? 'it'}
          {ruleCount
            ? `, and it is taken out of ${pluralize(ruleCount, 'routing rule')} that file into it`
            : ''}
          . Issues already filed stay in the tracker and stay linked to their incidents.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
        <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isPending}>
          {isPending ? 'Removing…' : 'Remove target'}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

export { RemoveIntegrationTargetDialog };
