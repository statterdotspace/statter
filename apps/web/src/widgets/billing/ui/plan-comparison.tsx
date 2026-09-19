'use client';

import { useState } from 'react';
import { Check, ChevronDown, Minus } from 'lucide-react';
import {
  PLAN_FEATURE_GROUPS,
  PLAN_TIERS,
  useSubscription,
  type FeatureValue,
  type PlanTier,
} from '@/entities/billing';
import { WORKSPACE_PLAN_ORDER, type WorkspacePlan } from '@/entities/workspace';
import { useCheckout } from '@/features/billing';
import { Badge } from '@statter/ui/components/badge';
import { Button } from '@statter/ui/components/button';
import { Skeleton } from '@statter/ui/components/skeleton';
import { cn } from '@/shared/lib/utils';
import { Card } from '@statter/ui/components';

const GRID_COLS = 'grid grid-cols-[minmax(9rem,1.6fr)_repeat(4,minmax(7rem,1fr))]';

const FeatureCell = ({ value, highlight }: { value: FeatureValue; highlight: boolean }) => (
  <div className={cn('flex items-center px-4 py-3 text-sm', highlight && 'bg-primary/[0.04]')}>
    {typeof value === 'string' ? (
      <span className="font-medium text-foreground/90">{value}</span>
    ) : value ? (
      <Check className="size-4 text-primary" strokeWidth={2.5} />
    ) : (
      <Minus className="size-4 text-muted-foreground/40" />
    )}
  </div>
);

const PlanHeaderCell = ({
  tier,
  currentPlan,
  onSelect,
  isProcessing,
}: {
  tier: PlanTier;
  currentPlan: WorkspacePlan;
  onSelect: (tier: PlanTier) => void;
  isProcessing: boolean;
}) => {
  const isCurrent = tier.plan === currentPlan;
  const isFree = tier.plan === 'free';
  const isDowngrade =
    WORKSPACE_PLAN_ORDER.indexOf(tier.plan) < WORKSPACE_PLAN_ORDER.indexOf(currentPlan);
  const highlight = tier.highlight && !isCurrent;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 px-4 py-4',
        highlight && 'bg-primary/[0.04]',
        isCurrent && 'bg-primary/[0.06]'
      )}
    >
      <div className="flex items-center gap-2">
        <span className="font-heading text-sm font-semibold">{tier.name}</span>
        {isCurrent ? (
          <Badge variant="secondary">Current</Badge>
        ) : (
          tier.badge && <Badge>{tier.badge}</Badge>
        )}
      </div>

      <div className="flex items-baseline gap-1">
        <span className="font-heading text-2xl font-semibold tracking-tight">
          ${tier.priceMonthly}
        </span>
        <span className="text-xs text-muted-foreground">/ mo</span>
      </div>

      {isCurrent ? (
        <Button size="sm" variant="outline" className="w-full" disabled>
          Current plan
        </Button>
      ) : isFree ? (
        <Button size="sm" variant="outline" className="w-full" disabled>
          Free
        </Button>
      ) : (
        <Button
          size="sm"
          variant={isDowngrade ? 'outline' : 'default'}
          className="w-full"
          onClick={() => onSelect(tier)}
          disabled={isProcessing || !tier.paddlePriceId}
        >
          {isDowngrade ? 'Downgrade' : 'Upgrade'}
        </Button>
      )}
    </div>
  );
};

const PlanComparison = () => {
  const subscriptionQuery = useSubscription();
  const { openCheckout, isOpening } = useCheckout();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleGroup = (name: string) => setCollapsed((prev) => ({ ...prev, [name]: !prev[name] }));

  if (subscriptionQuery.isLoading) {
    return <Skeleton className="h-[520px] rounded-xl" />;
  }

  const currentPlan = subscriptionQuery.data?.plan ?? 'free';

  return (
    <Card className="overflow-x-auto">
      <div className="min-w-[52rem]">
        {/* Plan header row — sticky so CTAs stay visible while scrolling features. */}
        <div
          className={cn(
            GRID_COLS,
            'sticky top-0 z-10 divide-x divide-border border-b border-border bg-card'
          )}
        >
          <div className="flex items-end px-4 py-4">
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Compare plans
            </span>
          </div>
          {PLAN_TIERS.map((tier) => (
            <PlanHeaderCell
              key={tier.plan}
              tier={tier}
              currentPlan={currentPlan}
              onSelect={openCheckout}
              isProcessing={isOpening}
            />
          ))}
        </div>

        {PLAN_FEATURE_GROUPS.map((group) => {
          const isCollapsed = collapsed[group.name];
          return (
            <div key={group.name} className="border-b bg-background border-border last:border-b-0">
              <button
                type="button"
                onClick={() => toggleGroup(group.name)}
                className="flex w-full items-center gap-2 bg-background px-4 py-2.5 text-left text-sm font-medium transition-colors hover:bg-muted/40"
              >
                <ChevronDown
                  className={cn(
                    'size-4 text-muted-foreground transition-transform',
                    isCollapsed && '-rotate-90'
                  )}
                />
                {group.name}
              </button>

              {!isCollapsed &&
                group.rows.map((row) => (
                  <div
                    key={row.label}
                    className={cn(GRID_COLS, 'divide-x divide-border border-t border-border')}
                  >
                    <div className="flex items-center px-4 py-3 text-sm text-muted-foreground">
                      {row.label}
                    </div>
                    {PLAN_TIERS.map((tier) => (
                      <FeatureCell
                        key={tier.plan}
                        value={row.values[tier.plan]}
                        highlight={tier.plan === currentPlan}
                      />
                    ))}
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
};

export { PlanComparison };
