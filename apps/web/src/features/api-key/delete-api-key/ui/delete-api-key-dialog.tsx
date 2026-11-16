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
import type { ApiKey } from '@/entities/api-key';

interface DeleteApiKeyDialogProps {
  isOpen: boolean;
  apiKey: ApiKey | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}

const DeleteApiKeyDialog = ({
  isOpen,
  apiKey,
  onOpenChange,
  onConfirm,
  isSubmitting,
}: DeleteApiKeyDialogProps) => {
  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete API key?</AlertDialogTitle>
          <AlertDialogDescription>
            {apiKey
              ? `This removes “${apiKey.name}” from the list entirely, including the record of when it was used. If it is still live anywhere, revoke it instead.`
              : 'This action cannot be undone.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={isSubmitting}>
            {isSubmitting ? 'Deleting...' : 'Delete key'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export { DeleteApiKeyDialog };
