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
    <li className="flex h-12 items-center justify-between gap-3 pr-1.5 pl-3 transition-colors hover:bg-muted/40">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-md border',
            tag.color
              ? TAG_COLOR_CLASSES[tag.color as keyof typeof TAG_COLOR_CLASSES]
              : 'border-border text-muted-foreground'
          )}
        >
          <TagIcon className="size-3" />
        </span>
        <span className="truncate text-sm font-medium text-foreground">{tag.name}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <Link
          href={`/${workspaceSlug}/monitors?tag=${tag.id}`}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'tabular-nums')}
        >
          {count} {count === 1 ? 'monitor' : 'monitors'}
        </Link>
        <TagActionsMenu onEdit={() => onEdit(tag)} onDelete={() => onDelete(tag)} />
      </div>
    </li>
  );
};

export { TagItem };
