'use client';

import { Tag as TagIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import { Skeleton } from '@statter/ui/components/skeleton';
import type { Tag } from '@/entities/tag';
import { TagItem } from './tag-item';

const listFrameClass = 'divide-y divide-border overflow-hidden rounded-lg border border-border';

interface TagListProps {
  tags: Tag[];
  isLoading: boolean;
  workspaceSlug: string;
  onEdit: (tag: Tag) => void;
  onDelete: (tag: Tag) => void;
}

const TagList = ({ tags, isLoading, workspaceSlug, onEdit, onDelete }: TagListProps) => {
  if (isLoading) {
    return (
      <div className={listFrameClass}>
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex h-12 items-center gap-2.5 px-3">
            <Skeleton className="size-6 rounded-md" />
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="ml-auto h-7 w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (tags.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={TagIcon} />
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
    <ul className={listFrameClass}>
      {tags.map((tag) => (
        <TagItem
          key={tag.id}
          tag={tag}
          workspaceSlug={workspaceSlug}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
};

export { TagList };
