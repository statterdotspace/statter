import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { BellRing, Clock, Repeat } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { describeTierTiming } from '../../../shared/lib/describe';
import type { PolicyNodeData } from '../../model/types';

const PolicyNodeComponent = ({ data }: NodeProps<Node<PolicyNodeData>>) => {
  return (
    <div
      className={cn(
        'w-64 rounded-2xl border border-border bg-card px-4 py-3.5 text-card-foreground shadow-lg shadow-foreground/10 transition-opacity',
        data.dimmed && 'opacity-25'
      )}
    >
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-card !bg-amber-500"
      />

      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-100 text-amber-700 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
          <BellRing className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{data.name}</p>
          <p className="text-[11px] text-muted-foreground">if nobody acknowledges</p>
        </div>
        {data.isDefault ? (
          <span className="rounded-full border border-emerald-300 bg-emerald-100 px-1.5 py-px text-[10px] text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            default
          </span>
        ) : null}
      </div>

      <ol className="mt-3 space-y-1.5 border-l border-dashed border-border pl-3">
        {data.tiers.map((tier) => (
          <li key={tier.order} className="relative">
            <span className="absolute -left-[15px] top-1 size-1.5 rounded-full bg-amber-400" />
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Clock className="size-2.5" />
              {describeTierTiming(tier.offsetMinutes)}
            </div>
            <p className="text-xs text-foreground">{tier.targets.join(', ') || '—'}</p>
          </li>
        ))}
      </ol>

      {data.repeatTimes > 0 ? (
        <div className="mt-2.5 inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
          <Repeat className="size-2.5" />
          then repeats ×{data.repeatTimes}
        </div>
      ) : null}
    </div>
  );
};

export const PolicyNode = memo(PolicyNodeComponent);
