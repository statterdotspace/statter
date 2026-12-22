// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { Plus } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@statter/ui/components/dropdown-menu';
import type { IncidentExternalIssue } from '@/proprietary/entities/integration';
import { useCreateExternalIssue } from '../model/use-create-external-issue';

interface CreateExternalIssueMenuProps {
  incidentId: string;
  linked: IncidentExternalIssue[];
}

const CreateExternalIssueMenu = ({ incidentId, linked }: CreateExternalIssueMenuProps) => {
  const { availableTargets, create, isCreating } = useCreateExternalIssue(incidentId, linked);

  if (availableTargets.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="outline" size="sm" className="gap-1.5" disabled={isCreating}>
            <Plus className="size-3.5" />
            Create issue
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>File into</DropdownMenuLabel>
          {availableTargets.map((target) => (
            <DropdownMenuItem key={target.id} onClick={() => create(target.id)}>
              {target.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export { CreateExternalIssueMenu };
