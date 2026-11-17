'use client';

import { Button } from '@statter/ui/components/button';
import { Checkbox } from '@statter/ui/components/checkbox';
import { API_KEY_SCOPES, API_KEY_SCOPE_PRESETS } from '@/entities/api-key';
import type { ApiKeyScope } from '@/entities/api-key';

interface ApiKeyScopePickerProps {
  value: ApiKeyScope[];
  onChange: (next: ApiKeyScope[]) => void;
  showPresets?: boolean;
  error?: string;
}

const toggle = (scopes: ApiKeyScope[], scope: ApiKeyScope): ApiKeyScope[] =>
  scopes.includes(scope) ? scopes.filter((item) => item !== scope) : [...scopes, scope];

const sameSet = (left: readonly ApiKeyScope[], right: readonly ApiKeyScope[]): boolean =>
  left.length === right.length && left.every((scope) => right.includes(scope));

/**
 * One flat column, in the order the scopes are declared. A two-column grid of
 * groups left ragged gaps whenever one column ran out of scopes first.
 */
const ApiKeyScopePicker = ({
  value,
  onChange,
  showPresets = true,
  error,
}: ApiKeyScopePickerProps) => {
  return (
    <div className="flex flex-col gap-3">
      {showPresets ? (
        <div className="flex flex-wrap gap-2">
          {API_KEY_SCOPE_PRESETS.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant={sameSet(value, preset.scopes) ? 'default' : 'outline'}
              title={preset.description}
              onClick={() => onChange([...preset.scopes])}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      ) : null}

      <div className="divide-y divide-border rounded-lg border border-border">
        {API_KEY_SCOPES.map((scope) => (
          <label
            key={scope.value}
            className="flex cursor-pointer items-start gap-3 px-3 py-2.5 transition-colors first:rounded-t-lg last:rounded-b-lg hover:bg-muted/50"
          >
            <Checkbox
              className="mt-0.5"
              checked={value.includes(scope.value)}
              onCheckedChange={() => onChange(toggle(value, scope.value))}
            />
            {/* The scope code shares the label's line so the hint keeps the full width. */}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{scope.label}</span>
                <code className="shrink-0 font-mono text-xs text-neutral-400">{scope.value}</code>
              </span>
              <span className="text-xs text-neutral-500">{scope.hint}</span>
            </span>
          </label>
        ))}
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
};

export { ApiKeyScopePicker };
