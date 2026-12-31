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

/** Plane-like rows: 32px tall, muted until hovered, the active one on a quiet fill. */
const ITEM_CLASS = 'flex h-8 items-center gap-2 rounded-md px-2 text-sm transition-colors';
const ITEM_IDLE_CLASS =
  'text-sidebar-foreground/75 hover:bg-foreground/5 hover:text-sidebar-foreground';
const ITEM_ACTIVE_CLASS = 'bg-foreground/[0.07] font-medium text-sidebar-foreground';
const ICON_CLASS = 'size-4 shrink-0 text-muted-foreground';
const ICON_ACTIVE_CLASS = 'text-sidebar-foreground';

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
            aria-current={isActive ? 'page' : undefined}
            className={cn(ITEM_CLASS, isActive ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS)}
          >
            {Icon && <Icon className={cn(ICON_CLASS, isActive && ICON_ACTIVE_CLASS)} />}
            <span className="truncate">{name}</span>
          </Link>
        </li>
      );
    }

    const link = (
      <Link
        href={path}
        aria-current={isActive ? 'page' : undefined}
        className="group flex h-8 min-w-0 flex-1 items-center gap-2 px-2 text-sm"
      >
        {Icon && <Icon className={cn(ICON_CLASS, isActive && ICON_ACTIVE_CLASS)} />}
        <span className="truncate">{name}</span>
      </Link>
    );

    return (
      <li>
        <div
          className={cn(
            'flex items-center rounded-md pr-1 transition-colors',
            isActive ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS
          )}
        >
          {link}
          <button
            type="button"
            onClick={() => setOverride(!isOpen)}
            aria-expanded={isOpen}
            aria-label={isOpen ? `Collapse ${name}` : `Expand ${name}`}
            className="cursor-pointer rounded p-1 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
          >
            <ChevronRight
              className={cn('size-3.5 transition-transform duration-200', isOpen && 'rotate-90')}
            />
          </button>
        </div>

        <div
          className={cn(
            'grid transition-[grid-template-rows] duration-200 ease-out',
            isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <ul className="ml-4 flex flex-col gap-px overflow-hidden border-l border-sidebar-border pl-2 [&>*:first-child]:mt-0.5 [&>*:last-child]:mb-1">
            {subLinks.map((subLink) => (
              <li key={subLink.path}>
                <Link
                  href={subLink.path}
                  aria-current={isSubLinkActive(activePath, subLink) ? 'page' : undefined}
                  tabIndex={isOpen ? undefined : -1}
                  className={cn(
                    'block h-7 truncate rounded-md px-2 text-[13px] leading-7 transition-colors',
                    isSubLinkActive(activePath, subLink) ? ITEM_ACTIVE_CLASS : ITEM_IDLE_CLASS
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
