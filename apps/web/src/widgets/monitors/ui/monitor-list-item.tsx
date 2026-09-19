import Link from 'next/link';
import { Activity, Globe, Link2 } from 'lucide-react';
import type { Monitor } from '@/entities';
import { Checkbox } from '@statter/ui/components/checkbox';
import { monitorStatusClass } from '@/entities/monitor';
import { MonitorActionsMenu } from './monitor-actions-menu';
import { cn } from '@/shared/lib/utils';

interface MonitorListItemProps {
  monitor: Monitor;
  workspaceSlug: string;
  isSelected: boolean;
  onToggleSelect: (monitorId: string, checked: boolean) => void;
  onEdit: (monitor: Monitor) => void;
  onDelete: (monitor: Monitor) => void;
}

const MonitorListItem = ({
  monitor,
  workspaceSlug,
  isSelected,
  onToggleSelect,
  onEdit,
  onDelete,
}: MonitorListItemProps) => {
  return (
    <div className="p-2 bg-zinc-50 border border-neutral-200 rounded-xl">
      <article className="group bg-background flex items-start gap-3 rounded-xl shadow-md shadow-foreground/7.5 px-4 py-3 transition-colors">
        <div className="mt-0.5 relative flex size-11 shrink-0 items-center justify-center">
          <div
            className={cn(
              'pointer-events-none absolute flex size-11 items-center justify-center rounded-full border border-neutral-200 text-neutral-700 transition-opacity',
              isSelected ? 'opacity-0' : 'opacity-100 group-hover:opacity-0'
            )}
          >
            <Activity className="size-5" />
          </div>
          <Checkbox
            aria-label={`Select ${monitor.name}`}
            checked={isSelected}
            onCheckedChange={(checked) => onToggleSelect(monitor.id, checked === true)}
            className={cn(
              'size-11 rounded-full border-neutral-300 bg-transparent transition-opacity data-checked:border-neutral-900 data-checked:bg-neutral-900 data-checked:text-white [&_[data-slot=checkbox-indicator]>svg]:size-5',
              isSelected
                ? 'pointer-events-auto opacity-100'
                : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100'
            )}
          />
        </div>

        <Link
          href={`/${workspaceSlug}/monitors/${monitor.id}`}
          className="min-w-0 flex-1 space-y-1.5 px-1 py-0.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate hover:text-primary transition-colors text-md leading-none font-semibold text-neutral-900">
              {monitor.name}
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${monitorStatusClass[monitor.status]}`}
            >
              {monitor.status}
            </span>
            {monitor.uptime30dPct !== null && (
              <span className="text-xs text-neutral-500 tabular-nums">
                {monitor.uptime30dPct}% uptime
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <Link2 className="size-3.5" />
              <span className="max-w-[520px] truncate">{monitor.url}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="size-3.5" />
              {monitor.region.toUpperCase()} · {monitor.type.toUpperCase()}
            </span>
          </div>
        </Link>

        <MonitorActionsMenu onEdit={() => onEdit(monitor)} onDelete={() => onDelete(monitor)} />
      </article>
    </div>
  );
};

export { MonitorListItem };
