import { Database, Globe, HeartPulse, Lock, Network, Radio, Route, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import type { MonitorType } from '@/entities';

const iconByType: Record<MonitorType, LucideIcon> = {
  https: Globe,
  http: Globe,
  tcp: Network,
  dns: Route,
  ssl: Lock,
  ping: Radio,
  heartbeat: HeartPulse,
  postgres: Database,
  mysql: Database,
  mongodb: Database,
  redis: Zap,
};

interface MonitorTypeIconProps {
  type: MonitorType;
  className?: string;
}

const MonitorTypeIcon = ({ type, className }: MonitorTypeIconProps) => {
  const Icon = iconByType[type] ?? Globe;
  return <Icon className={cn('size-4', className)} aria-hidden />;
};

export { MonitorTypeIcon, iconByType };
