'use client';

import { Tag as TagIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Skeleton } from '@statter/ui/components/skeleton';
import type { Tag } from '@/entities/tag';
import { TagItem } from './tag-item';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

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
    <ul className="flex flex-col gap-2">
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
