'use client';

import { Label, PolarRadiusAxis, RadialBar, RadialBarChart } from 'recharts';
import { ShieldCheck } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@statter/ui/components/chart';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';
import { Skeleton } from '@statter/ui/components/skeleton';
import { formatCount, formatDuration, type IncidentKpiResponse } from '@/entities/analytics';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';

interface IncidentStatusCardProps {
  data?: IncidentKpiResponse;
  isLoading?: boolean;
}

const chartConfig = {
  resolved: { label: 'Resolved', color: 'var(--primary)' },
  open: { label: 'Open', color: 'var(--chart-2)' },
} satisfies ChartConfig;

const FooterStat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col gap-0.5">
    <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
    <span className="font-mono text-sm font-medium tabular-nums">{value}</span>
  </div>
);

export const IncidentStatusCard = ({ data, isLoading }: IncidentStatusCardProps) => {
  if (isLoading || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Incident status</CardTitle>
          <CardDescription>Open vs resolved incidents</CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[200px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const chartData = [{ resolved: data.resolvedIncidents, open: data.openIncidents }];
  const resolutionRate =
    data.totalIncidents > 0
      ? Math.round((data.resolvedIncidents / data.totalIncidents) * 100)
      : null;

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>Incident status</CardTitle>
        <CardDescription>Open vs resolved incidents</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center justify-center pb-0">
        {data.totalIncidents === 0 ? (
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyMedia>
                <EmptyIllustration icon={ShieldCheck} className="w-24" />
              </EmptyMedia>
              <EmptyTitle>No incidents</EmptyTitle>
              <EmptyDescription>Every monitor stayed healthy in this period.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
            <RadialBarChart
              data={chartData}
              startAngle={180}
              endAngle={0}
              innerRadius={60}
              outerRadius={100}
            >
              <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
              <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
                <Label
                  content={({ viewBox }) => {
                    if (!viewBox || !('cx' in viewBox) || !('cy' in viewBox)) return null;
                    const cx = Number(viewBox.cx ?? 0);
                    const cy = Number(viewBox.cy ?? 0);
                    return (
                      <text x={cx} y={cy} textAnchor="middle">
                        <tspan
                          x={cx}
                          y={cy - 16}
                          className="fill-foreground text-2xl font-semibold"
                        >
                          {formatCount(data.totalIncidents)}
                        </tspan>
                        <tspan x={cx} y={cy + 4} className="fill-muted-foreground text-xs">
                          incidents
                        </tspan>
                      </text>
                    );
                  }}
                />
              </PolarRadiusAxis>
              <RadialBar
                dataKey="resolved"
                stackId="incidents"
                cornerRadius={5}
                fill="var(--color-resolved)"
                className="stroke-transparent stroke-2"
              />
              <RadialBar
                dataKey="open"
                stackId="incidents"
                cornerRadius={5}
                fill="var(--color-open)"
                className="stroke-transparent stroke-2"
              />
            </RadialBarChart>
          </ChartContainer>
        )}
      </CardContent>
      <CardFooter className="grid grid-cols-3 gap-3">
        <FooterStat label="Resolved" value={resolutionRate != null ? `${resolutionRate}%` : '—'} />
        <FooterStat label="MTTR" value={formatDuration(data.mttrSeconds)} />
        <FooterStat label="MTBF" value={formatDuration(data.mtbfSeconds)} />
      </CardFooter>
    </Card>
  );
};
