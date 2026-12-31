'use client';

import { ChartNoAxesCombined } from 'lucide-react';

import { useState } from 'react';
import { formatCount, type BreakdownItem } from '@/entities/analytics';
import { DetailsSection } from '@/shared/ui/details-layout';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@statter/ui/components/tabs';
import { AnalyticsSectionEmpty } from './analytics-section-empty';

export interface BreakdownTab {
  value: string;
  label: string;
  items: BreakdownItem[];
  renderLabel?: (item: BreakdownItem) => string;
  formatValue?: (item: BreakdownItem) => string;
}

interface BreakdownCardProps {
  title: string;
  tabs: BreakdownTab[];
  isLoading?: boolean;
  className?: string;
}

/** A dense row with its share drawn as a faint bar behind the label. */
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
    <div className="relative flex h-8 items-center justify-between gap-3 rounded-md px-2 transition-colors hover:bg-muted/40">
      <div
        className="absolute inset-y-1 left-0 rounded-sm bg-primary/10"
        style={{ width: `${width}%` }}
        aria-hidden
      />
      <span className="relative z-10 truncate text-sm text-foreground" title={label}>
        {label}
      </span>
      <span className="relative z-10 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
        {display}
      </span>
    </div>
  );
};

const BreakdownList = ({ tab }: { tab: BreakdownTab }) => {
  if (tab.items.length === 0) {
    return (
      <AnalyticsSectionEmpty
        icon={ChartNoAxesCombined}
        title="No data for this period"
        description="Data will appear here once monitor checks are recorded for this period."
      />
    );
  }

  const max = Math.max(...tab.items.map((item) => item.count));
  return (
    <div className="flex flex-col">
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

export const BreakdownCard = ({ title, tabs, isLoading, className }: BreakdownCardProps) => {
  const [value, setValue] = useState(tabs[0]?.value ?? '');

  return (
    <Tabs value={value} onValueChange={setValue} className={className}>
      <DetailsSection
        title={title}
        action={
          <TabsList className="h-7">
            {tabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="px-2 text-xs">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        }
      >
        <div className="min-h-[200px]">
          {isLoading ? (
            <div className="flex flex-col gap-1">
              {Array.from({ length: 6 }).map((_, i) => (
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
      </DetailsSection>
    </Tabs>
  );
};
