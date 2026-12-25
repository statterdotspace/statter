import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Megaphone, TriangleAlert } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { channelIcon } from '../../../shared/lib/channel-icon';
import type { ChannelNodeData } from '../../model/types';

const ChannelNodeComponent = ({ data }: NodeProps<Node<ChannelNodeData>>) => {
  const Icon = data.missing ? TriangleAlert : data.fallback ? Megaphone : channelIcon[data.channel];

  return (
    <div
      className={cn(
        'flex w-52 items-center gap-2.5 rounded-2xl border bg-card px-3.5 py-3 text-card-foreground shadow-lg shadow-foreground/10 transition-opacity',
        data.missing
          ? 'border-dashed border-destructive/50'
          : data.fallback
            ? 'border-dashed border-border bg-muted/60'
            : 'border-border',
        data.dimmed && 'opacity-25'
      )}
    >
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!size-2 !border-none !bg-muted-foreground/60"
      />
      {data.fallback ? (
        <Handle
          id="top"
          type="target"
          position={Position.Top}
          className="!size-2 !border-none !bg-muted-foreground/40"
        />
      ) : null}
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full border',
          data.missing
            ? 'border-destructive/50 text-destructive'
            : 'border-border text-muted-foreground'
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{data.name}</p>
        <p className="text-[11px] text-muted-foreground">
          {data.missing ? 'deleted — fix the rule' : data.caption}
        </p>
      </div>
    </div>
  );
};

export const ChannelNode = memo(ChannelNodeComponent);
