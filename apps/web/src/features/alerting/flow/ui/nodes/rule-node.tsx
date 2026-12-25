import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ArrowDown, Network, Route } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { RuleNodeData } from '../../model/types';

const RuleNodeComponent = ({ data }: NodeProps<Node<RuleNodeData>>) => {
  const Icon = data.isCatchAll ? Network : Route;

  return (
    <div
      className={cn(
        'w-64 rounded-2xl border bg-card px-4 py-3.5 text-card-foreground shadow-lg shadow-foreground/10 transition-opacity',
        data.isCatchAll
          ? 'border-dashed border-border bg-muted/60'
          : 'border-border',
        !data.enabled && 'opacity-60',
        data.dimmed && 'opacity-25'
      )}
    >
      <Handle
        id="prev"
        type="target"
        position={Position.Top}
        className="!size-2 !border-none !bg-muted-foreground/40"
      />
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!size-2 !border-none !bg-muted-foreground/60"
      />

      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-muted-foreground">#{data.position}</span>
            {!data.enabled ? (
              <span className="rounded-full border border-border px-1.5 py-px text-[10px] text-muted-foreground">
                paused
              </span>
            ) : null}
            {data.continueEvaluating ? (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-sky-300 bg-sky-100 px-1.5 py-px text-[10px] text-sky-700 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
                <ArrowDown className="size-2.5" />
                keeps checking
              </span>
            ) : null}
          </div>
          <p className="truncate text-sm font-semibold text-foreground">{data.name}</p>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1">
        {data.chips.length === 0 ? (
          <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
            Any incident
          </span>
        ) : (
          data.chips.map((chip) => (
            <span
              key={chip.label}
              className={cn('rounded-md border px-1.5 py-0.5 text-[11px]', chip.className)}
            >
              {chip.label}
            </span>
          ))
        )}
      </div>

      {data.destinationCount === 0 ? (
        <p className="mt-2 text-[11px] text-muted-foreground">stays silent</p>
      ) : null}

      <Handle
        id="match"
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-card !bg-muted-foreground"
      />
      {data.hasFallThrough ? (
        <Handle
          id="next"
          type="source"
          position={Position.Bottom}
          className="!size-2 !border-none !bg-muted-foreground/40"
        />
      ) : null}
    </div>
  );
};

export const RuleNode = memo(RuleNodeComponent);
