'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  LineChart,
  type LucideIcon,
} from 'lucide-react';
import { incidentTriggerLabel, type Incident } from '@/entities/incident';
import { useDateFormatter } from '@/shared/lib/date';
import { cn } from '@/shared/lib/utils';
import { Button } from '@statter/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@statter/ui/components/card';
import { Separator } from '@statter/ui/components/separator';

interface IncidentDetailsSidebarProps {
  incident: Incident;
  workspaceSlug: string;
}

const formatDuration = (start: string, end: string) => {
  const seconds = Math.max(
    0,
    Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000)
  );
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h ${minutes % 60}m`;
};

const IncidentDetailsSidebar = ({ incident, workspaceSlug }: IncidentDetailsSidebarProps) => {
  const formatter = useDateFormatter();
  const [copied, setCopied] = useState(false);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(incident.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable — nothing to do */
    }
  };

  const monitorHref = `/${workspaceSlug}/monitors/${incident.monitorId}`;

  const details: { label: string; value: React.ReactNode }[] = [
    {
      label: 'URL',
      value: (
        <a
          href={incident.monitor.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex max-w-[180px] items-center gap-1 truncate text-primary transition-colors hover:underline"
        >
          <span className="truncate">{incident.monitor.url}</span>
          <ExternalLink className="size-3 shrink-0" />
        </a>
      ),
    },
    { label: 'Trigger', value: incidentTriggerLabel[incident.trigger] },
    { label: 'Cause', value: <span className="capitalize">{incident.cause}</span> },
    { label: 'Created', value: formatter.dateTimeSeconds(incident.startedAt) },
    {
      label: 'Resolved',
      value: incident.resolvedAt
        ? formatter.dateTimeSeconds(incident.resolvedAt)
        : 'Awaiting recovery',
    },
    {
      label: 'Time to acknowledge',
      value: incident.acknowledgedAt
        ? formatDuration(incident.startedAt, incident.acknowledgedAt)
        : 'Not acknowledged yet',
    },
  ];

  const related: { label: string; href: string; icon: LucideIcon }[] = [
    { label: 'View monitor', href: monitorHref, icon: Activity },
    { label: 'Monitor history', href: `${monitorHref}?tab=history`, icon: BarChart3 },
    { label: 'Uptime graph', href: `${monitorHref}?tab=uptime`, icon: LineChart },
  ];

  return (
    <div className="space-y-5">
      <Card className="gap-0 py-0">
        <CardHeader className="px-5 pt-5 pb-4">
          <CardTitle className="text-base font-semibold">Incident details</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="space-y-3 px-5 py-4 text-sm">
          {details.map(({ label, value }) => (
            <div key={label} className="flex items-start justify-between gap-3">
              <span className="shrink-0 text-muted-foreground">{label}</span>
              <span className="min-w-0 text-right font-medium text-foreground">{value}</span>
            </div>
          ))}
          <div className="flex items-center justify-between gap-3">
            <span className="shrink-0 text-muted-foreground">Incident ID</span>
            <button
              type="button"
              onClick={copyId}
              className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground transition-colors hover:text-primary"
              title="Copy incident ID"
            >
              <span className="max-w-[140px] truncate font-mono text-xs">{incident.id}</span>
              {copied ? (
                <Check className="size-3.5 shrink-0 text-emerald-500" />
              ) : (
                <Copy className="size-3.5 shrink-0" />
              )}
            </button>
          </div>
        </CardContent>
      </Card>

      <div className="gap-0 py-0">
        {related.map(({ label, href, icon: Icon }) => (
          <Button
            key={label}
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-2.5 font-normal text-foreground"
            render={<Link href={href} />}
          >
            <Icon className={cn('size-4 text-muted-foreground')} />
            <span className="flex-1 text-left">{label}</span>
            <ExternalLink className="size-3.5 text-muted-foreground" />
          </Button>
        ))}
      </div>
    </div>
  );
};

export { IncidentDetailsSidebar };
