'use client';

import Link from 'next/link';
import { cn } from '@/shared/lib/utils';
import { useStatusPageEditorNav } from '../model/use-status-page-editor-nav';

interface StatusPageEditorNavProps {
  statusPageId: string;
  workspaceSlug: string;
}

/** Settings-style section tabs under the editor header — an underline marks the open one. */
const StatusPageEditorNav = ({ statusPageId, workspaceSlug }: StatusPageEditorNavProps) => {
  const sections = useStatusPageEditorNav(workspaceSlug, statusPageId);

  return (
    <nav aria-label="Status page sections" className="shrink-0 border-b bg-background">
      <ul className="mx-auto flex h-10 w-full max-w-5xl items-stretch gap-4 overflow-x-auto px-6">
        {sections.map((section) => (
          <li key={section.href} className="flex">
            <Link
              href={section.href}
              aria-current={section.isActive ? 'page' : undefined}
              className={cn(
                'flex items-center border-b-2 border-transparent text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
                section.isActive && 'border-foreground font-medium text-foreground'
              )}
            >
              {section.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export { StatusPageEditorNav };
