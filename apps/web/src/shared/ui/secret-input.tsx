'use client';

import { Button } from '@statter/ui/components/button';
import { FieldLabel } from '@statter/ui/components/field-label';
import { Input } from '@statter/ui/components/input';
import type { SecretFieldValue } from '@/shared/lib/secret-field';

export type SecretStoredState = 'set' | 'unset' | 'unreadable';

interface SecretInputProps {
  id: string;
  label: string;
  /** What the server holds: the secret itself is never sent to the browser. */
  stored: SecretStoredState;
  value: SecretFieldValue;
  onChange: (value: SecretFieldValue) => void;
  disabled?: boolean;
}

const SecretInput = ({ id, label, stored, value, onChange, disabled }: SecretInputProps) => {
  const hasStored = stored === 'set';

  if (value.mode === 'clear') {
    return (
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
          <span className="text-muted-foreground">Will be removed on save</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange({ mode: 'keep', value: '' })}
          >
            Undo
          </Button>
        </div>
      </div>
    );
  }

  if (value.mode === 'keep' && hasStored) {
    return (
      <div className="flex flex-col gap-1.5">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
          <span id={id}>Saved</span>
          <span className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => onChange({ mode: 'replace', value: '' })}
            >
              Change
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => onChange({ mode: 'clear', value: '' })}
            >
              Remove
            </Button>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          value={value.value}
          disabled={disabled}
          onChange={(event) => onChange({ mode: 'replace', value: event.target.value })}
        />
        {hasStored ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange({ mode: 'keep', value: '' })}
          >
            Cancel
          </Button>
        ) : null}
      </div>
      {stored === 'unreadable' ? (
        <p className="text-xs text-destructive">
          The saved value can no longer be read. Enter it again.
        </p>
      ) : null}
    </div>
  );
};

export { SecretInput };
