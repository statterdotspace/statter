'use client';

import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { formatCount, type BreakdownItem } from '@/entities/analytics';
import { Card } from '@/shared/ui/card';
import { Skeleton } from '@/shared/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';

export interface BreakdownTab {
  value: string;
  label: string;
  metricLabel: string;
  items: BreakdownItem[];
  renderLabel?: (item: BreakdownItem) => string;
  /** Format the trailing value; defaults to a plain count. */
  formatValue?: (item: BreakdownItem) => string;
}

interface BreakdownCardProps {
  tabs: BreakdownTab[];
  icon: LucideIcon;
  isLoading?: boolean;
}

const BreakdownRow = ({
  label,
  count,
  max,
  display,
}: {
  label: string;
  count: number;
  max: number;
  display: string;
}) => {
  const width = max > 0 ? Math.max(2, (count / max) * 100) : 0;
  return (
    <div className="relative flex items-center justify-between gap-3 rounded-md px-2 py-1.5">
      <div
        className="absolute inset-y-0 left-0 rounded-md bg-primary/10"
        style={{ width: `${width}%` }}
        aria-hidden
      />
      <span className="relative z-10 truncate text-sm text-foreground">{label}</span>
      <span className="relative z-10 text-sm font-medium tabular-nums text-muted-foreground">
        {display}
      </span>
    </div>
  );
};

const BreakdownList = ({ tab }: { tab: BreakdownTab }) => {
  if (tab.items.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        No data available
      </div>
    );
  }
  const max = Math.max(...tab.items.map((item) => item.count));
  return (
    <div className="flex flex-col gap-1">
      {tab.items.map((item) => (
        <BreakdownRow
          key={item.key}
          label={tab.renderLabel ? tab.renderLabel(item) : item.label}
          count={item.count}
          max={max}
          display={tab.formatValue ? tab.formatValue(item) : formatCount(item.count)}
        />
      ))}
    </div>
  );
};

export const BreakdownCard = ({ tabs, icon: Icon, isLoading }: BreakdownCardProps) => {
  const [value, setValue] = useState(tabs[0]?.value ?? '');
  const activeTab = tabs.find((tab) => tab.value === value) ?? tabs[0];

  return (
    <Card className="gap-0 overflow-hidden border border-neutral-200 py-0 ring-0">
      <Tabs value={value} onValueChange={setValue}>
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <TabsList variant="line">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Icon className="size-3.5" />
            {activeTab?.metricLabel}
          </span>
        </div>
        <div className="min-h-[200px] p-3">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-7 w-full" />
              ))}
            </div>
          ) : (
            tabs.map((tab) => (
              <TabsContent key={tab.value} value={tab.value}>
                <BreakdownList tab={tab} />
              </TabsContent>
            ))
          )}
        </div>
      </Tabs>
    </Card>
  );
};
