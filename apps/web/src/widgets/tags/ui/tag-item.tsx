'use client';

import Link from 'next/link';
import { Tag as TagIcon } from 'lucide-react';
import { buttonVariants } from '@statter/ui/components/button';
import { cn } from '@statter/ui/lib/utils';
import type { Tag } from '@/entities/tag';
import { TagActionsMenu } from './tag-actions-menu';
import { TAG_COLOR_CLASSES } from '@/entities/tag/model/schemas';

interface TagItemProps {
  tag: Tag;
  workspaceSlug: string;
  onEdit: (tag: Tag) => void;
  onDelete: (tag: Tag) => void;
}

const TagItem = ({ tag, workspaceSlug, onEdit, onDelete }: TagItemProps) => {
  const count = tag.monitorCount ?? 0;

  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'size-7 flex border rounded-md items-center justify-center p-1',
            tag.color
              ? TAG_COLOR_CLASSES[tag.color as keyof typeof TAG_COLOR_CLASSES]
              : 'border-border'
          )}
        >
          <TagIcon className={cn('size-3.5 shrink-0', !tag.color && 'text-muted-foreground')} />
        </div>
        <span className="text-sm font-medium">{tag.name}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <Link
          href={`/${workspaceSlug}/monitors?tag=${tag.id}`}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
        >
          {count} {count === 1 ? 'monitor' : 'monitors'}
        </Link>
        <TagActionsMenu onEdit={() => onEdit(tag)} onDelete={() => onDelete(tag)} />
      </div>
    </li>
  );
};

export { TagItem };
