'use client';

import Link from 'next/link';
import { useDeploymentMode } from '../model/deployment-mode';

interface UpgradeLinkProps {
  workspaceSlug?: string;
  className?: string;
  children: React.ReactNode;
}

const UpgradeLink = ({ workspaceSlug, className, children }: UpgradeLinkProps) => {
  const { isCloud } = useDeploymentMode();

  const section = isCloud ? 'billing' : 'settings/license';
  const href = workspaceSlug ? `/${workspaceSlug}/${section}` : `/${section}`;

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
};

export { UpgradeLink };
