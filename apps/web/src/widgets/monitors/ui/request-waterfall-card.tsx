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
import { DetailsSection } from '@/shared/ui/details-layout';
import { Skeleton } from '@statter/ui/components/skeleton';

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
    <DetailsSection
      title="Request breakdown"
      description={
        hasSamples
          ? `DNS, TCP, TLS, first byte and transfer across ${waterfall?.sampledChecks} check(s).`
          : 'Phase timings are recorded for HTTP and HTTPS monitors.'
      }
    >
      {waterfallQuery.isLoading ? (
        <Skeleton className="h-32 rounded-lg" />
      ) : !hasSamples ? (
        <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
          No phase data for this period yet.
        </p>
      ) : (
        <div className="space-y-3">
          {/* One stacked bar: the shape of a request at a glance. */}
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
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

          <div className="flex flex-col">
            {phases.map((phase) => (
              <div
                key={phase.phase}
                className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 text-sm transition-colors hover:bg-muted/50"
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: colorFor(phase.phase) }}
                />
                <span
                  className="w-24 shrink-0 font-medium text-foreground"
                  title={hintFor(phase.phase)}
                >
                  {labelFor(phase.phase)}
                </span>
                <span className="w-14 shrink-0 text-right tabular-nums text-foreground">
                  {formatMs(phase.avgMs)}
                </span>
                <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {phase.sharePct}%
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  Minimum {formatMs(phase.minMs)} · Maximum {formatMs(phase.maxMs)}
                </span>
              </div>
            ))}
          </div>

          {waterfall?.avgTotalMs !== null && waterfall?.avgTotalMs !== undefined ? (
            <p className="px-2 text-xs text-muted-foreground">
              Average total response time: {formatMs(waterfall.avgTotalMs)}
            </p>
          ) : null}
        </div>
      )}
    </DetailsSection>
  );
};

export { RequestWaterfallCard };
