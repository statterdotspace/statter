'use client';

import { SettingsRow } from '@/shared/ui/settings-layout';
import { Input } from '@statter/ui/components/input';

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

const ColorField = ({ id, label, value, disabled, onChange }: ColorFieldProps) => (
  <SettingsRow label={label} htmlFor={id}>
    <div className="flex items-center gap-2">
      <input
        type="color"
        aria-label={`${label} picker`}
        className="size-9 shrink-0 cursor-pointer rounded-lg border bg-transparent disabled:cursor-not-allowed disabled:opacity-50"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#2563eb'}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <Input
        id={id}
        placeholder="#2563eb"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  </SettingsRow>
);

export { ColorField };
