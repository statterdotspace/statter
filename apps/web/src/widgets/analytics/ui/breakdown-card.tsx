'use client';

import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@statter/ui/components/empty';

import { ChartNoAxesCombined } from 'lucide-react';

import { useState } from 'react';
import { formatCount, type BreakdownItem } from '@/entities/analytics';
import { Card } from '@statter/ui/components/card';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

export interface BreakdownTab {
  value: string;
  label: string;
  items: BreakdownItem[];
  renderLabel?: (item: BreakdownItem) => string;
  formatValue?: (item: BreakdownItem) => string;
}

interface BreakdownCardProps {
  tabs: BreakdownTab[];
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
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <EmptyIllustration icon={ChartNoAxesCombined} className="w-24" />
          </EmptyMedia>
          <EmptyTitle>No data for this period</EmptyTitle>
          <EmptyDescription>
            Data will appear here once monitor checks are recorded for this period.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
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

export const BreakdownCard = ({ tabs, isLoading }: BreakdownCardProps) => {
  const [value, setValue] = useState(tabs[0]?.value ?? '');

  return (
    <Card className="py-0">
      <Tabs value={value} onValueChange={setValue}>
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <TabsList variant="line">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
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
