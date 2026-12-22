// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { ExternalLink, Unlink } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@statter/ui/components/card';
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
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-sm">External issues</CardTitle>
        <CreateExternalIssueMenu incidentId={incidentId} linked={issues} />
      </CardHeader>
      <CardContent>
        {isLoading ? null : issues.length === 0 ? (
          <p className="text-xs text-neutral-500">No issue is linked to this incident.</p>
        ) : (
          <ul className="space-y-2">
            {issues.map((issue) => (
              <li key={issue.id} className="flex items-start justify-between gap-2 text-sm">
                <span className="flex min-w-0 items-start gap-2">
                  <IntegrationProviderIcon
                    provider={issue.provider}
                    className="size-8"
                    iconClassName="size-4"
                  />
                  <span className="min-w-0">
                    <a
                      href={issue.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium hover:underline"
                    >
                      {issue.externalKey}
                      <ExternalLink className="size-3" />
                    </a>
                    <span className="block text-xs text-neutral-500">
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
                  disabled={unlinkingId === issue.id}
                  onClick={() => unlink(issue)}
                >
                  <Unlink className="size-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};

export { IncidentExternalIssuesCard };
