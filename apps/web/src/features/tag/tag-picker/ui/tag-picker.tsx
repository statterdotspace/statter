'use client';

import { useMemo, useState } from 'react';
import { Tag as TagIcon } from 'lucide-react';
import { MultiSelect } from '@statter/ui/components/multi-select';
import type { MultiSelectOption } from '@statter/ui/components/multi-select';
import { useTags } from '@/entities/tag';
import type { Tag } from '@/entities/tag';
import { CreateTagDialog } from '../../create-tag/ui/create-tag-dialog';

interface TagPickerProps {
  value: string[];
  onChange: (value: string[]) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Multi-select for tag names. Options come from the workspace's tags; the
 * "Create tag" action opens the create dialog (prefilled with the search
 * query) and selects the new tag once it is created.
 */
const TagPicker = ({ value, onChange, id, placeholder = 'Select tags...', disabled, className }: TagPickerProps) => {
  const tagsQuery = useTags();
  const [createOpen, setCreateOpen] = useState(false);
  const [draftName, setDraftName] = useState('');

  const tagIcon = (color?: string | null) => (
    <TagIcon className={color ? `text-${color}-600` : 'text-muted-foreground'} />
  );

  const options = useMemo<MultiSelectOption[]>(() => {
    const fromApi = (tagsQuery.data ?? []).map((tag) => ({
      value: tag.name,
      label: tag.name,
      icon: tagIcon(tag.color),
    }));
    // Include any already-selected names that are not (yet) in the fetched list.
    const known = new Set(fromApi.map((option) => option.value));
    const extras = value
      .filter((name) => !known.has(name))
      .map((name) => ({ value: name, label: name, icon: tagIcon(null) }));
    return [...fromApi, ...extras];
  }, [tagsQuery.data, value]);

  const handleCreated = (tag: Tag) => {
    if (!value.includes(tag.name)) {
      onChange([...value, tag.name]);
    }
  };

  return (
    <>
      <MultiSelect
        id={id}
        className={className}
        options={options}
        value={value}
        onValueChange={onChange}
        placeholder={placeholder}
        searchPlaceholder="Search tag..."
        emptyMessage="No tags found."
        disabled={disabled}
        onCreateOption={(query) => {
          setDraftName(query);
          setCreateOpen(true);
        }}
        createOptionLabel={(query) => (query ? `Create "${query}"` : 'Create tag')}
      />

      <CreateTagDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultName={draftName}
        onCreated={handleCreated}
      />
    </>
  );
};

export { TagPicker };
