'use client';

import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

const ColorField = ({ id, label, value, disabled, onChange }: ColorFieldProps) => (
  <div className="flex flex-col gap-1">
    <Label htmlFor={id}>{label}</Label>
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
  </div>
);

export { ColorField };
