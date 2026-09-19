'use client';

import type { StatusPageDomainStatus } from '@/entities/status-page';
import { Badge } from '@statter/ui/components/badge';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';

const StatusBadge = ({ status }: { status: StatusPageDomainStatus }) => {
  const { label } = STATUS_COPY[status];

  if (status === 'active') {
    return (
      <Badge className="gap-1 bg-emerald-500/10 text-emerald-700">
        <CheckCircle2 className="size-3" />
        {label}
      </Badge>
    );
  }

  if (status === 'failed') {
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="size-3" />
        {label}
      </Badge>
    );
  }

  return (
    <Badge variant="outline" className="gap-1">
      <Clock className="size-3" />
      {label}
    </Badge>
  );
};

export { StatusBadge };
import { STATUS_COPY } from './constants';
