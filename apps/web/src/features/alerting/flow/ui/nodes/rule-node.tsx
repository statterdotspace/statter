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
        'w-64 rounded-2xl border bg-white px-4 py-3.5 shadow-lg shadow-neutral-200/75 transition-opacity',
        data.isCatchAll
          ? 'border-dashed border-neutral-300 bg-neutral-50/60'
          : 'border-neutral-200',
        !data.enabled && 'opacity-60',
        data.dimmed && 'opacity-25'
      )}
    >
      <Handle
        id="prev"
        type="target"
        position={Position.Top}
        className="!size-2 !border-none !bg-neutral-300"
      />
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!size-2 !border-none !bg-neutral-400"
      />

      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-neutral-400">#{data.order}</span>
            {!data.enabled ? (
              <span className="rounded-full border border-neutral-200 px-1.5 py-px text-[10px] text-neutral-500">
                off
              </span>
            ) : null}
            {data.continueEvaluating ? (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-sky-200 bg-sky-50 px-1.5 py-px text-[10px] text-sky-700">
                <ArrowDown className="size-2.5" />
                keeps going
              </span>
            ) : null}
          </div>
          <p className="truncate text-sm font-semibold text-neutral-900">{data.name}</p>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1">
        {data.chips.length === 0 ? (
          <span className="rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 text-[11px] text-neutral-500">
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
        <p className="mt-2 text-[11px] text-neutral-400">notifies nothing</p>
      ) : null}

      <Handle
        id="match"
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-white !bg-neutral-700"
      />
      {data.hasFallThrough ? (
        <Handle
          id="next"
          type="source"
          position={Position.Bottom}
          className="!size-2 !border-none !bg-neutral-300"
        />
      ) : null}
    </div>
  );
};

export const RuleNode = memo(RuleNodeComponent);
