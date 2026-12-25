import { Globe } from 'lucide-react';
import { cn } from '@statter/ui/lib/utils';
import type { MonitorType } from '../model/types';
import { monitorTypeIcon } from '../lib/constants';

interface MonitorTypeIconProps {
  type: MonitorType;
  className?: string;
}

const MonitorTypeIcon = ({ type, className }: MonitorTypeIconProps) => {
  const Icon = monitorTypeIcon[type] ?? Globe;
  return <Icon className={cn('size-4', className)} aria-hidden />;
};

export { MonitorTypeIcon };
