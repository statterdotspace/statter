'use client';

import { GlassLayout } from 'fumadocs-ui/layouts/glass';
import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import type * as PageTree from 'fumadocs-core/page-tree';
import type { ReactNode } from 'react';

/**
 * Wraps Fumadocs' glass `DocsLayout` so the root-toggle icons (Statter API /
 * SDK / MCP) stay a fixed size.
 *
 * The glass layout's default tab `transform` wraps each icon in a
 * `[&_svg]:size-full` box, which the glass sidebar renders as a large hero
 * card — blowing our line icons up to ~150px. Overriding `tabs.transform` with
 * a fixed-size wrapper keeps them small in the trigger, hero card and dropdown.
 *
 * `tabs.transform` must be a function, which a Server Component can't pass to a
 * Client Component — hence this thin client wrapper.
 */
export function DocsGlassLayout({
  tree,
  base,
  children,
}: {
  tree: PageTree.Root;
  base: BaseLayoutProps;
  children: ReactNode;
}) {
  return (
    <GlassLayout
      tree={tree}
      {...base}
      tabs={{
        transform: (option, node) =>
          node.icon
            ? {
                ...option,
                icon: (
                  <span className="inline-flex items-center justify-center [&_svg]:size-5">
                    {node.icon}
                  </span>
                ),
              }
            : option,
      }}
    >
      {children}
    </GlassLayout>
  );
}
