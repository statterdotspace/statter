import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Zap } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import type { TriggerNodeData } from '../../model/types';

const TriggerNodeComponent = ({ data }: NodeProps<Node<TriggerNodeData>>) => {
  return (
    <div
      className={cn(
        'flex w-52 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-card-foreground shadow-lg shadow-foreground/10 transition-opacity',
        data.dimmed && 'opacity-25'
      )}
    >
      <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
        <span className="absolute inline-flex size-2.5 rounded-full bg-destructive/50 motion-safe:animate-ping" />
        <Zap className="size-4.5 text-destructive" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-tight">Incident opens</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          checked against {data.ruleCount} {data.ruleCount === 1 ? 'rule' : 'rules'}, top first
        </p>
      </div>
      <Handle
        id="out"
        type="source"
        position={Position.Right}
        className="!size-2 !border-none !bg-muted-foreground/60"
      />
    </div>
  );
};

export const TriggerNode = memo(TriggerNodeComponent);
