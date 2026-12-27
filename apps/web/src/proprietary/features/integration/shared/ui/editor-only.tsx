// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@statter/ui/components/tooltip';
import { WRITE_RESTRICTED_HINT } from '@/entities/workspace';

/**
 * Wraps a write action that the caller already disabled for a read-only
 * member, so hovering or focusing it says why. Renders the child as is for
 * members who can write.
 */
const EditorOnly = ({ allowed, children }: { allowed: boolean; children: ReactNode }) =>
  allowed ? (
    children
  ) : (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} className="inline-flex" />}>
        {children}
      </TooltipTrigger>
      <TooltipContent side="top">{WRITE_RESTRICTED_HINT}</TooltipContent>
    </Tooltip>
  );

export { EditorOnly };
