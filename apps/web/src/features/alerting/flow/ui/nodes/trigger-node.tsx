import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Zap } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { TriggerNodeData } from '../../model/types';

const TriggerNodeComponent = ({ data }: NodeProps<Node<TriggerNodeData>>) => {
  return (
    <div
      className={cn(
        'flex w-52 items-center gap-3 rounded-2xl border border-neutral-900 bg-neutral-900 px-4 py-3.5 text-white shadow-lg shadow-neutral-200/75 transition-opacity',
        data.dimmed && 'opacity-25'
      )}
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10">
        <span className="absolute inline-flex size-2.5 animate-ping rounded-full bg-emerald-400/70" />
        <Zap className="size-4.5 text-emerald-300" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-tight">Incoming incident</p>
        <p className="mt-0.5 text-xs text-neutral-400">
          matched against {data.ruleCount} {data.ruleCount === 1 ? 'rule' : 'rules'}
        </p>
      </div>
      <Handle
        id="out"
        type="source"
        position={Position.Right}
        className="!size-2 !border-none !bg-neutral-400"
      />
    </div>
  );
};

export const TriggerNode = memo(TriggerNodeComponent);
