'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { NotificationConfig } from '@/entities/notification';
import { Button } from '@statter/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@statter/ui/components/dialog';
import { Input } from '@statter/ui/components/input';
import { FieldLabel } from '@statter/ui/components/field-label';
import type { EmailDestinationsDiff } from '../model/use-notifications';

interface EmailDestinationsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Email destinations already connected for the workspace. */
  destinations: NotificationConfig[];
  onSave: (diff: EmailDestinationsDiff) => Promise<unknown>;
  isSaving: boolean;
}

interface EmailRow {
  /** Stable key for the row; not the destination id. */
  key: string;
  /** Set only for rows backed by an existing destination. */
  existingId?: string;
  /** The address this row started with (lowercased), for change detection. */
  original: string;
  email: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const randomKey = () => Math.random().toString(36).slice(2);

const emptyRow = (): EmailRow => ({ key: randomKey(), original: '', email: '' });

const readEmail = (config: Record<string, unknown>): string =>
  typeof config.email === 'string' ? config.email : '';

const rowsFromDestinations = (destinations: NotificationConfig[]): EmailRow[] => {
  if (destinations.length === 0) return [emptyRow()];
  return destinations.map((destination) => {
    const email = readEmail(destination.config);
    return { key: randomKey(), existingId: destination.id, original: email.toLowerCase(), email };
  });
};

const EmailDestinationsDialog = ({
  open,
  onOpenChange,
  destinations,
  onSave,
  isSaving,
}: EmailDestinationsDialogProps) => {
  const [rows, setRows] = useState<EmailRow[]>(() => rowsFromDestinations(destinations));

  useEffect(() => {
    if (open) {
      setRows(rowsFromDestinations(destinations));
    }
  }, [open, destinations]);

  const addRow = () => setRows((current) => [...current, emptyRow()]);

  const removeRow = (key: string) =>
    setRows((current) => {
      const next = current.filter((row) => row.key !== key);
      return next.length > 0 ? next : [emptyRow()];
    });

  const updateRow = (key: string, email: string) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, email } : row)));

  const buildDiff = (): EmailDestinationsDiff | null => {
    const create: string[] = [];
    const update: { id: string; email: string }[] = [];
    const remove: string[] = [];
    // Everything that will still exist after saving, for the duplicate check.
    const resulting: string[] = [];

    for (const row of rows) {
      const email = row.email.trim().toLowerCase();

      if (row.existingId) {
        if (!email) {
          // Cleared an existing address → drop that destination.
          remove.push(row.existingId);
          continue;
        }
        if (!EMAIL_REGEX.test(email)) {
          toast.error('Please enter valid email addresses.');
          return null;
        }
        resulting.push(email);
        if (email !== row.original) {
          update.push({ id: row.existingId, email });
        }
        continue;
      }

      // New row: a blank one is simply ignored.
      if (!email) continue;
      if (!EMAIL_REGEX.test(email)) {
        toast.error('Please enter valid email addresses.');
        return null;
      }
      resulting.push(email);
      create.push(email);
    }

    const seen = new Set<string>();
    for (const email of resulting) {
      if (seen.has(email)) {
        toast.error('Please remove duplicate emails.');
        return null;
      }
      seen.add(email);
    }

    return { create, update, remove };
  };

  const handleSave = async () => {
    const diff = buildDiff();
    if (!diff) return;

    if (diff.create.length === 0 && diff.update.length === 0 && diff.remove.length === 0) {
      onOpenChange(false);
      return;
    }

    await onSave(diff);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Email destinations</DialogTitle>
          <DialogDescription>
            Alert emails straight to an inbox. Add as many addresses as you need.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <FieldLabel hint="Each address receives the alerts routed to the Email channel.">
            Email
          </FieldLabel>

          <div className="space-y-2">
            {rows.map((row) => (
              <div key={row.key} className="flex gap-2">
                <Input
                  placeholder="name@company.com"
                  value={row.email}
                  onChange={(event) => updateRow(row.key, event.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => removeRow(row.key)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button type="button" variant="outline" onClick={addRow}>
            <Plus className="size-4" />
            Add email
          </Button>
        </div>

        <DialogFooter>
          <Button type="button" className="w-full" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export { EmailDestinationsDialog };
