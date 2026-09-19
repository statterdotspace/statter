import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { BellRing, Clock, Repeat } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { PolicyNodeData } from '../../model/types';

const PolicyNodeComponent = ({ data }: NodeProps<Node<PolicyNodeData>>) => {
  return (
    <div
      className={cn(
        'w-64 rounded-2xl border border-neutral-200 bg-white px-4 py-3.5 shadow-lg shadow-neutral-200/75 transition-opacity',
        data.dimmed && 'opacity-25'
      )}
    >
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-white !bg-amber-500"
      />

      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-600">
          <BellRing className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-900">{data.name}</p>
          <p className="text-[11px] text-neutral-400">escalation policy</p>
        </div>
        {data.isDefault ? (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-px text-[10px] text-emerald-700">
            default
          </span>
        ) : null}
      </div>

      <ol className="mt-3 space-y-1.5 border-l border-dashed border-neutral-200 pl-3">
        {data.tiers.map((tier, index) => (
          <li key={tier.order} className="relative">
            <span className="absolute -left-[15px] top-1 size-1.5 rounded-full bg-amber-400" />
            <div className="flex items-center gap-1 text-[11px] text-neutral-400">
              <Clock className="size-2.5" />
              {index === 0 && tier.delayMinutes === 0 ? 'immediately' : `+${tier.delayMinutes}m`}
            </div>
            <p className="text-xs text-neutral-700">{tier.targets.join(', ') || '—'}</p>
          </li>
        ))}
      </ol>

      {data.repeatTimes > 0 ? (
        <div className="mt-2.5 inline-flex items-center gap-1 rounded-md border border-neutral-200 px-1.5 py-0.5 text-[10px] text-neutral-500">
          <Repeat className="size-2.5" />
          repeats ×{data.repeatTimes}
        </div>
      ) : null}
    </div>
  );
};

export const PolicyNode = memo(PolicyNodeComponent);
