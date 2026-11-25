'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import React from 'react';
import { cn } from '@/shared/lib/utils';

export type SubLink = {
  name: string;
  path: string;
  exact?: boolean;
};

type Props = {
  name: string;
  path: string;
  Icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  isActive: boolean;
  subLinks?: SubLink[];
  defaultOpen?: boolean;
  activePath?: string;
};

const isSubLinkActive = (activePath: string, { path, exact }: SubLink) =>
  exact ? activePath === path : activePath === path || activePath.startsWith(`${path}/`);

const NavItem = React.memo(
  function NavItem({
    name,
    path,
    Icon,
    isActive,
    subLinks,
    defaultOpen = false,
    activePath = '',
  }: Props) {
    const hasSubLinks = !!subLinks?.length;

    const [override, setOverride] = React.useState<boolean | null>(null);
    const isOpen = override ?? defaultOpen;

    React.useEffect(() => {
      setOverride(null);
    }, [activePath]);

    if (!hasSubLinks) {
      return (
        <li>
          <Link
            href={path}
            className={cn(
              'hover:bg-foreground/5 group flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-all',
              {
                'bg-primary/10 hover:bg-primary/15 text-primary': isActive,
              }
            )}
          >
            {Icon && <Icon className="size-4" />}
            {name}
          </Link>
        </li>
      );
    }

    const link = (
      <Link
        href={path}
        className={cn(
          'group flex flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-all',
          { 'text-primary': isActive }
        )}
      >
        {Icon && <Icon className="size-4" />}
        {name}
      </Link>
    );

    return (
      <li>
        <div
          className={cn('hover:bg-foreground/5 flex items-center rounded-lg pr-1 transition-all', {
            'bg-primary/10 hover:bg-primary/15': isActive,
          })}
        >
          {link}
          <button
            type="button"
            onClick={() => setOverride(!isOpen)}
            aria-expanded={isOpen}
            aria-label={isOpen ? `Collapse ${name}` : `Expand ${name}`}
            className="hover:bg-foreground/10 cursor-pointer rounded-md p-1 transition-colors"
          >
            <ChevronRight
              className={cn(
                'size-3.5 text-neutral-500 transition-transform duration-200',
                isOpen && 'rotate-90',
                isActive && 'text-primary'
              )}
            />
          </button>
        </div>

        <div
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-out',
            isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <ul className="ml-4.25 flex flex-col gap-0.5 overflow-hidden border-l border-neutral-200 pl-2 [&>*:first-child]:mt-1 [&>*:last-child]:mb-1">
            {subLinks.map((subLink) => (
              <li key={subLink.path}>
                <Link
                  href={subLink.path}
                  aria-current={isSubLinkActive(activePath, subLink) ? 'page' : undefined}
                  tabIndex={isOpen ? undefined : -1}
                  className={cn(
                    'hover:bg-foreground/5 block rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-600 transition-all',
                    isSubLinkActive(activePath, subLink) &&
                      'bg-primary/10 hover:bg-primary/15 text-primary'
                  )}
                >
                  {subLink.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </li>
    );
  },
  (prev, next) =>
    prev.isActive === next.isActive &&
    prev.name === next.name &&
    prev.path === next.path &&
    prev.activePath === next.activePath &&
    prev.defaultOpen === next.defaultOpen &&
    prev.subLinks === next.subLinks
);

export default NavItem;
