// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Pencil, Trash2 } from 'lucide-react';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { incidentSeverityLabel } from '@/entities/incident';
import type { IncidentSeverity } from '@/entities/incident';
import type { IntegrationTarget } from '@/proprietary/entities/integration';

interface IntegrationTargetRowProps {
  target: IntegrationTarget;
  onEdit: () => void;
  onRemove: () => void;
}

const MANUAL_WEBHOOK_HINT =
  'Statter could not register a webhook on this project. State is still synced every 10 minutes; to get updates instantly, add the connection webhook URL and secret in the project settings (rotate the secret to try registering again).';

const Chip = ({ children, title }: { children: React.ReactNode; title?: string }) => (
  <Badge
    variant="outline"
    title={title}
    className="h-5 px-1.5 text-[11px] font-normal text-muted-foreground"
  >
    {children}
  </Badge>
);

const IntegrationTargetRow = ({ target, onEdit, onRemove }: IntegrationTargetRowProps) => {
  const container = target.containerName ?? target.containerId;
  const mapping = Object.entries(target.config.severityMapping ?? {}).filter(([, value]) => value);

  return (
    <li className="flex items-center justify-between gap-3 px-1 py-2.5">
      <div className="min-w-0 space-y-1.5">
        <p className="truncate text-sm">
          <span className="font-medium">{container}</span>
          {target.name !== container ? (
            <span className="text-muted-foreground"> · {target.name}</span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-1">
          {target.enabled ? null : <Chip>disabled</Chip>}
          {target.provider === 'gitlab' && !target.config.webhookId ? (
            <Chip title={MANUAL_WEBHOOK_HINT}>webhook: manual</Chip>
          ) : null}
          {target.config.syncComments ? <Chip>comments</Chip> : null}
          {target.config.onResolve === 'close' ? <Chip>closes on resolve</Chip> : null}
          {target.config.reuseOpenIssueForMonitor ? <Chip>reuses open issue</Chip> : null}
          {mapping.map(([severity, value]) => (
            <Chip key={severity}>
              {incidentSeverityLabel[severity as IncidentSeverity] ?? severity} → {value}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button size="icon-sm" variant="ghost" aria-label="Edit target" onClick={onEdit}>
          <Pencil className="size-3.5" />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label="Remove target" onClick={onRemove}>
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </li>
  );
};

export { IntegrationTargetRow };
