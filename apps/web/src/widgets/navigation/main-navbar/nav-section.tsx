'use client';

import React from 'react';
import NavItem, { type SubLink } from './nav-item';

type LinkItem = {
  name: string;
  path: string;
  icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  subLinks?: SubLink[];
};

type Props = {
  title?: string;
  links: LinkItem[];
  activePath: string;
  matchExact?: boolean;
};

const NavSection = React.memo(
  function NavSection({ title, links, activePath, matchExact = false }: Props) {
    return (
      <div>
        {title && <h6 className="mb-1 px-2 text-xs font-medium text-muted-foreground">{title}</h6>}
        <ul className="flex flex-col gap-px">
          {links.map((link) => {
            const isActive = matchExact
              ? activePath === link.path
              : activePath === link.path || activePath.startsWith(link.path + '/');

            return (
              <NavItem
                key={link.path}
                name={link.name}
                path={link.path}
                Icon={link.icon}
                isActive={isActive}
                subLinks={link.subLinks}
                defaultOpen={isActive}
                activePath={activePath}
              />
            );
          })}
        </ul>
      </div>
    );
  },
  (prev, next) => prev.activePath === next.activePath && prev.links.length === next.links.length
);

export default NavSection;
