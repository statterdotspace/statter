'use client';

import { useState } from 'react';
import { ChevronDown, ListFilter } from 'lucide-react';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@statter/ui/components/command';
import { Popover, PopoverContent, PopoverTrigger } from '@statter/ui/components/popover';
import { fieldEmptyValue, isFieldActive, type FilterField } from './types';

interface FiltersMenuProps {
  fields: readonly FilterField[];
  onChange?: () => void;
}

/**
 * The "Filter" trigger and its two-step command menu: first pick an attribute,
 * then pick a value for it. Selecting a value commits the filter and closes the
 * menu; the active count rides in a badge on the trigger.
 */
const FiltersMenu = ({ fields, onChange }: FiltersMenuProps) => {
  const [open, setOpen] = useState(false);
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);

  const activeCount = fields.filter(isFieldActive).length;
  const activeField = fields.find((field) => field.id === activeFieldId) ?? null;

  const reset = () => setActiveFieldId(null);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) reset();
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={<Button variant="outline" size={'lg'} className="gap-1.5 font-normal" />}
      >
        <ListFilter className="size-4" />
        Filter
        {activeCount > 0 ? (
          <Badge className="ml-0.5 size-4 rounded-full px-0 tabular-nums">{activeCount}</Badge>
        ) : null}
        <ChevronDown className="chevron size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-0" sideOffset={6}>
        <Command>
          {activeField ? (
            <>
              <CommandInput autoFocus placeholder={`${activeField.label}...`} />
              <CommandList>
                <CommandEmpty>No results.</CommandEmpty>
                <CommandGroup>
                  {Object.entries(activeField.items)
                    .filter(([value]) => value !== fieldEmptyValue(activeField))
                    .map(([value, label]) => (
                      <CommandItem
                        key={value}
                        value={label}
                        data-checked={activeField.value === value}
                        onSelect={() => {
                          activeField.onChange(value);
                          onChange?.();
                          handleOpenChange(false);
                        }}
                      >
                        {label}
                      </CommandItem>
                    ))}
                </CommandGroup>
              </CommandList>
            </>
          ) : (
            <>
              <CommandInput autoFocus placeholder="Filter..." />
              <CommandList>
                <CommandEmpty>No results.</CommandEmpty>
                <CommandGroup>
                  {fields.map((field) => (
                    <CommandItem
                      key={field.id}
                      value={field.label}
                      disabled={field.disabled}
                      onSelect={() => setActiveFieldId(field.id)}
                    >
                      {field.icon}
                      {field.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export { FiltersMenu };
