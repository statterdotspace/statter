'use client';

import Link from 'next/link';
import { useInstanceConfig } from '../model/use-instance-config';

interface UpgradeLinkProps {
  workspaceSlug?: string;
  className?: string;
  children: React.ReactNode;
}

const UpgradeLink = ({ workspaceSlug, className, children }: UpgradeLinkProps) => {
  const { isCloud } = useInstanceConfig();

  const section = isCloud ? 'billing' : 'settings/license';
  const href = workspaceSlug ? `/${workspaceSlug}/${section}` : `/${section}`;

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
};

export { UpgradeLink };
