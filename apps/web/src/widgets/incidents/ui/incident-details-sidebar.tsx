'use client';

import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Hash,
  LineChart,
  ShieldCheck,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import type { Incident } from '@/entities/incident';
import { PropertyList, PropertyRow, PropertySection } from '@/shared/ui/property-list';
import { useIncidentDetailsView } from '../model/use-incident-details-view';

interface IncidentDetailsSidebarProps {
  incident: Incident;
  workspaceSlug: string;
}

/**
 * The read-only half of the property panel — what fired, where, when and how
 * fast someone picked it up — plus shortcuts to the monitor behind it.
 * Sits under the editable rows of `IncidentActionsBar`.
 */
const IncidentDetailsSidebar = ({ incident, workspaceSlug }: IncidentDetailsSidebarProps) => {
  const view = useIncidentDetailsView(incident);
  const monitorHref = `/${workspaceSlug}/monitors/${incident.monitorId}`;

  const related: { label: string; href: string; icon: LucideIcon }[] = [
    { label: 'View monitor', href: monitorHref, icon: Activity },
    { label: 'Monitor history', href: `${monitorHref}?tab=history`, icon: BarChart3 },
    { label: 'Uptime graph', href: `${monitorHref}?tab=uptime`, icon: LineChart },
  ];

  return (
    <div className="space-y-5">
      <PropertyList>
        <PropertyRow label="Trigger" icon={view.TriggerIcon}>
          <span className="truncate">{view.triggerLabel}</span>
        </PropertyRow>
        <PropertyRow label="Cause" icon={AlertTriangle}>
          <span className="truncate capitalize">{incident.cause}</span>
        </PropertyRow>
        <PropertyRow label="Monitor URL" icon={Globe}>
          <a
            href={incident.monitor.url}
            target="_blank"
            rel="noreferrer"
            title={incident.monitor.url}
            className="inline-flex min-w-0 items-center gap-1 text-foreground transition-colors hover:text-primary hover:underline"
          >
            <span className="truncate">{incident.monitor.url}</span>
            <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
          </a>
        </PropertyRow>
        <PropertyRow label="Started" icon={CalendarClock}>
          <span className="truncate tabular-nums">{view.startedExact}</span>
        </PropertyRow>
        <PropertyRow label="Resolved" icon={CalendarCheck}>
          {view.resolvedExact ? (
            <span className="truncate tabular-nums">{view.resolvedExact}</span>
          ) : (
            <span className="truncate text-muted-foreground">Awaiting recovery</span>
          )}
        </PropertyRow>
        <PropertyRow label="Duration" icon={Timer}>
          <span className="truncate tabular-nums">{view.durationLabel}</span>
        </PropertyRow>
        <PropertyRow label="Acknowledged in" icon={ShieldCheck}>
          {view.timeToAcknowledgeLabel ? (
            <span className="truncate tabular-nums">{view.timeToAcknowledgeLabel}</span>
          ) : (
            <span className="truncate text-muted-foreground">Not acknowledged</span>
          )}
        </PropertyRow>
        <PropertyRow label="Incident ID" icon={Hash}>
          <button
            type="button"
            onClick={view.copyId}
            title="Copy incident ID"
            className="group/copy inline-flex min-w-0 items-center gap-1.5 text-foreground transition-colors hover:text-primary"
          >
            <span className="truncate font-mono text-xs">{incident.id}</span>
            {view.copiedId ? (
              <Check className="size-3.5 shrink-0 text-emerald-500" />
            ) : (
              <Copy className="size-3.5 shrink-0 text-muted-foreground group-hover/copy:text-primary" />
            )}
          </button>
        </PropertyRow>
      </PropertyList>

      <PropertySection title="Links" className="border-t border-border pt-4">
        <ul className="flex flex-col">
          {related.map(({ label, href, icon: Icon }) => (
            <li key={label}>
              <Link
                href={href}
                className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-foreground transition-colors hover:bg-muted/50"
              >
                <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                <span className="flex-1 truncate">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </PropertySection>
    </div>
  );
};

export { IncidentDetailsSidebar };
