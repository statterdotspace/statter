'use client';

import { Tag as TagIcon, Trash2 } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Skeleton } from '@statter/ui/components/skeleton';
import type { Tag } from '@/entities/tag';

interface TagListProps {
  tags: Tag[];
  isLoading: boolean;
  onDelete: (tag: Tag) => void;
}

const TagList = ({ tags, isLoading, onDelete }: TagListProps) => {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (tags.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <TagIcon className="size-5" />
          </EmptyMedia>
          <EmptyTitle>No tags yet</EmptyTitle>
          <EmptyDescription>
            Create a tag to group monitors and target them from notification rules.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {tags.map((tag) => (
        <li
          key={tag.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
        >
          <div className="flex items-center gap-3">
            <TagIcon
              className="size-4 shrink-0"
              style={{ color: tag.color ?? 'var(--muted-foreground)' }}
            />
            <span className="text-sm font-medium">{tag.name}</span>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${tag.name}`}
            onClick={() => onDelete(tag)}
          >
            <Trash2 className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  );
};

export { TagList };
