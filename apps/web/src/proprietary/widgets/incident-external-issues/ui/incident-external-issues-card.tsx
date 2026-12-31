// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { ExternalLink, Unlink } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { PropertySection } from '@/shared/ui/property-list';
import { integrationProviderMeta } from '@/proprietary/entities/integration';
import {
  CreateExternalIssueMenu,
  IntegrationProviderIcon,
} from '@/proprietary/features/integration';
import { useIncidentExternalIssuesCard } from '../model/use-incident-external-issues';

interface IncidentExternalIssuesCardProps {
  incidentId: string;
}

const IncidentExternalIssuesCard = ({ incidentId }: IncidentExternalIssuesCardProps) => {
  const { issues, isLoading, unlink, unlinkingId } = useIncidentExternalIssuesCard(incidentId);

  return (
    <PropertySection
      title="External issues"
      action={<CreateExternalIssueMenu incidentId={incidentId} linked={issues} />}
      className="border-t border-border pt-4"
    >
      {isLoading ? null : issues.length === 0 ? (
        <p className="px-2 text-xs text-muted-foreground">No issue is linked to this incident.</p>
      ) : (
        <ul className="flex flex-col">
          {issues.map((issue) => (
            <li
              key={issue.id}
              className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted/50"
            >
              <span className="flex min-w-0 items-center gap-2">
                <IntegrationProviderIcon
                  provider={issue.provider}
                  className="size-6"
                  iconClassName="size-3.5"
                />
                <span className="min-w-0">
                  <a
                    href={issue.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium hover:underline"
                  >
                    {issue.externalKey}
                    <ExternalLink className="size-3 text-muted-foreground" />
                  </a>
                  <span className="block truncate text-xs text-muted-foreground">
                    {integrationProviderMeta[issue.provider].name}
                    {issue.externalState ? ` · ${issue.externalState}` : ''}
                    {issue.externalAssignee ? ` · ${issue.externalAssignee}` : ''}
                  </span>
                </span>
              </span>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Unlink issue"
                className="text-muted-foreground hover:text-foreground"
                disabled={unlinkingId === issue.id}
                onClick={() => unlink(issue)}
              >
                <Unlink className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </PropertySection>
  );
};

export { IncidentExternalIssuesCard };
