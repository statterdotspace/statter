'use client';

import { Button } from '@statter/ui/components/button';
import { Checkbox } from '@statter/ui/components/checkbox';
import { API_KEY_SCOPES, API_KEY_SCOPE_PRESETS } from '@/entities/api-key';
import type { ApiKeyScope } from '@/entities/api-key';

interface ApiKeyScopePickerProps {
  value: ApiKeyScope[];
  onChange: (next: ApiKeyScope[]) => void;
  /** Presets are a starting point; hidden when editing an existing key. */
  showPresets?: boolean;
  error?: string;
}

const groups = [...new Set(API_KEY_SCOPES.map((scope) => scope.group))];

const toggle = (scopes: ApiKeyScope[], scope: ApiKeyScope): ApiKeyScope[] =>
  scopes.includes(scope) ? scopes.filter((item) => item !== scope) : [...scopes, scope];

const sameSet = (left: readonly ApiKeyScope[], right: readonly ApiKeyScope[]): boolean =>
  left.length === right.length && left.every((scope) => right.includes(scope));

/**
 * The scope checkboxes, grouped by resource, with presets for the three jobs
 * keys are usually minted for. A key carries only what its job needs, so a
 * leaked heartbeat token cannot delete monitors.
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

      <div className="grid gap-x-6 gap-y-4 mt-2 sm:grid-cols-2">
        {groups.map((group) => (
          <fieldset key={group} className="flex flex-col">
            <legend className="mb-2.5 text-xs font-medium tracking-wide text-neutral-500 uppercase">
              {group}
            </legend>
            <div className="flex flex-col gap-2.5">
              {API_KEY_SCOPES.filter((scope) => scope.group === group).map((scope) => (
                <label key={scope.value} className="flex items-start gap-2.5 text-sm">
                  <Checkbox
                    className="mt-1"
                    checked={value.includes(scope.value)}
                    onCheckedChange={() => onChange(toggle(value, scope.value))}
                  />
                  {/* The scope code shares the label's line so the hint keeps the full width. */}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-medium">{scope.label}</span>
                      <code className="shrink-0 font-mono text-xs text-neutral-400">
                        {scope.value}
                      </code>
                    </span>
                    <span className="text-xs text-neutral-500">{scope.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
};

export { ApiKeyScopePicker };
