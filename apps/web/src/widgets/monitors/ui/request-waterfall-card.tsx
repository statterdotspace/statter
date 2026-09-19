'use client';

import { useQuery } from '@tanstack/react-query';
import {
  isRequestPhase,
  requestPhaseColor,
  requestPhaseHint,
  requestPhaseLabel,
  type WaterfallPhase,
} from '@/entities/check';
import { checkApi } from '@/shared/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@statter/ui/components/card';

interface RequestWaterfallCardProps {
  monitorId: string;
  range: { from: Date; to: Date };
}

const labelFor = (phase: string) => (isRequestPhase(phase) ? requestPhaseLabel[phase] : phase);
const hintFor = (phase: string) => (isRequestPhase(phase) ? requestPhaseHint[phase] : '');
const colorFor = (phase: string) =>
  isRequestPhase(phase) ? requestPhaseColor[phase] : 'var(--muted-foreground)';

const formatMs = (value: number | null) => (value === null ? '—' : `${value} ms`);

/**
 * Every millisecond, attributed to a layer. One total says something is slow;
 * these five say which layer to go and fix.
 */
const RequestWaterfallCard = ({ monitorId, range }: RequestWaterfallCardProps) => {
  const waterfallQuery = useQuery({
    queryKey: ['monitor-waterfall', monitorId, range.from.toISOString(), range.to.toISOString()],
    queryFn: () => checkApi.waterfall(monitorId, range),
  });

  const waterfall = waterfallQuery.data;
  const phases: WaterfallPhase[] = waterfall?.phases ?? [];
  const hasSamples = (waterfall?.sampledChecks ?? 0) > 0;

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-base font-semibold text-neutral-900">
          Request breakdown
        </CardTitle>
        <CardDescription>
          {hasSamples
            ? `DNS, TCP, TLS, first byte and transfer across ${waterfall?.sampledChecks} check(s).`
            : 'Phase timings are recorded for HTTP and HTTPS monitors.'}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {waterfallQuery.isLoading ? (
          <div className="h-40 animate-pulse rounded-lg bg-neutral-100" />
        ) : !hasSamples ? (
          <p className="py-8 text-center text-sm text-neutral-500">
            No phase data for this period yet.
          </p>
        ) : (
          <>
            {/* One stacked bar: the shape of a request at a glance. */}
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-neutral-100">
              {phases.map((phase) =>
                phase.sharePct > 0 ? (
                  <div
                    key={phase.phase}
                    style={{
                      width: `${phase.sharePct}%`,
                      backgroundColor: colorFor(phase.phase),
                    }}
                    title={`${labelFor(phase.phase)} — ${phase.sharePct}%`}
                  />
                ) : null
              )}
            </div>

            <div className="space-y-2">
              {phases.map((phase) => (
                <div key={phase.phase} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: colorFor(phase.phase) }}
                  />
                  <span
                    className="w-24 shrink-0 text-sm font-medium text-neutral-900"
                    title={hintFor(phase.phase)}
                  >
                    {labelFor(phase.phase)}
                  </span>
                  <span className="w-14 shrink-0 text-right text-sm tabular-nums text-neutral-900">
                    {formatMs(phase.avgMs)}
                  </span>
                  <span className="w-12 shrink-0 text-right text-xs tabular-nums text-neutral-400">
                    {phase.sharePct}%
                  </span>
                  <span className="text-xs tabular-nums text-neutral-500">
                    p50 {formatMs(phase.p50Ms)} · p95 {formatMs(phase.p95Ms)} · p99{' '}
                    {formatMs(phase.p99Ms)}
                  </span>
                </div>
              ))}
            </div>

            {waterfall?.avgTotalMs !== null && waterfall?.avgTotalMs !== undefined ? (
              <p className="border-t border-neutral-100 pt-3 text-xs text-neutral-500">
                Average total response time: {formatMs(waterfall.avgTotalMs)}
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export { RequestWaterfallCard };
