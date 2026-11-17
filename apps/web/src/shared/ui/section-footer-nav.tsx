'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/shared/lib/utils';

interface SectionFooterNavProps {
  label: string;
  base: string;
  sections: { name: string; segment: string }[];
}

export const SectionFooterNav = ({ label, base, sections }: SectionFooterNavProps) => {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="mt-4 absolute bottom-8 left-1/2 z-10 flex min-h-16 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-lg shadow-black/5"
    >
      {sections.map(({ name, segment }) => {
        const href = `${base}${segment}`;
        const isActive = pathname === href || (!!segment && pathname.startsWith(`${href}/`));

        return (
          <Link
            key={name}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              isActive
                ? 'bg-primary/10 text-primary'
                : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
            )}
          >
            {name}
          </Link>
        );
      })}
    </nav>
  );
};
