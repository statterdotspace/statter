import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { TriangleAlert } from 'lucide-react';
import type { NotificationChannel } from '@/entities/notification';
import {
  DiscordIcon,
  MailIcon,
  MicrosoftTeamsIcon,
  OpsGenieIcon,
  PagerDutyIcon,
  SlackIcon,
  TelegramIcon,
  WebhookIcon,
} from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import type { ChannelNodeData } from '../../model/types';

type ChannelIcon = React.ComponentType<React.SVGProps<SVGSVGElement>>;

const channelIcons: Partial<Record<NotificationChannel, ChannelIcon>> = {
  email: MailIcon,
  telegram: TelegramIcon,
  slack: SlackIcon,
  discord: DiscordIcon,
  teams: MicrosoftTeamsIcon,
  webhook: WebhookIcon,
  pagerduty: PagerDutyIcon,
  opsgenie: OpsGenieIcon,
};

const ChannelNodeComponent = ({ data }: NodeProps<Node<ChannelNodeData>>) => {
  const Icon = data.missing ? TriangleAlert : (channelIcons[data.channel] ?? WebhookIcon);

  return (
    <div
      className={cn(
        'flex w-52 items-center gap-2.5 rounded-2xl border bg-card px-3.5 py-3 text-card-foreground shadow-lg shadow-foreground/10 transition-opacity',
        data.missing ? 'border-dashed border-rose-300 dark:border-rose-700' : 'border-border',
        data.dimmed && 'opacity-25'
      )}
    >
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!size-2 !border-none !bg-neutral-400"
      />
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-full border',
          data.missing ? 'border-rose-300 text-rose-500 dark:border-rose-700' : 'border-border text-muted-foreground'
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{data.name}</p>
        <p className="text-[11px] text-muted-foreground">notify</p>
      </div>
    </div>
  );
};

export const ChannelNode = memo(ChannelNodeComponent);
