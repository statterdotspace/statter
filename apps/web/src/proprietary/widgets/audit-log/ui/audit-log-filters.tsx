// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
'use client';

import { Activity, UserCheck } from 'lucide-react';
import { DateRangePicker } from '@statter/ui/components/date-range-picker';
import { SearchFilters } from '@/shared/ui/search-filters';
import type { DateRangeValue } from '@/shared/lib/date-range';

interface AuditLogFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  action?: string;
  onActionChange: (value?: string) => void;
  actionOptions: Record<string, string>;
  userId?: string;
  onUserIdChange: (value?: string) => void;
  userOptions: Record<string, string>;
  range: DateRangeValue;
  onRangeChange: (value: DateRangeValue) => void;
}

const AuditLogFilters = ({
  search,
  onSearchChange,
  action,
  onActionChange,
  actionOptions,
  userId,
  onUserIdChange,
  userOptions,
  range,
  onRangeChange,
}: AuditLogFiltersProps) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <SearchFilters
        search={{
          value: search,
          onChange: onSearchChange,
          label: 'Search audit log',
          placeholder: 'Search by action, user or target',
        }}
        fields={[
          {
            id: 'action',
            label: 'Action',
            icon: <Activity />,
            value: action ?? 'all',
            items: { all: 'Any action', ...actionOptions },
            onChange: (value) => onActionChange(value === 'all' ? undefined : value),
          },
          {
            id: 'user',
            label: 'User',
            icon: <UserCheck />,
            value: userId ?? 'all',
            items: { all: 'Any user', ...userOptions },
            onChange: (value) => onUserIdChange(value === 'all' ? undefined : value),
          },
        ]}
      />
      <DateRangePicker value={range} onChange={onRangeChange} />
    </div>
  );
};

export { AuditLogFilters };
