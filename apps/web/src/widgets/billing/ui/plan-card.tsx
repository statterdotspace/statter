import { Check } from 'lucide-react';
import type { BillingPlan } from '@/entities/billing';
import type { WorkspacePlan } from '@/entities/workspace';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';

const PLAN_DISPLAY_NAME: Record<WorkspacePlan, string> = {
  free: 'Free',
  pro: 'Pro',
  enterprise: 'Business',
};

const PLAN_ORDER: WorkspacePlan[] = ['free', 'pro', 'enterprise'];

interface PlanCardProps {
  plan: BillingPlan;
  currentPlan: WorkspacePlan;
  onSelect: (plan: BillingPlan) => void;
  isProcessing: boolean;
}

const PlanCard = ({ plan, currentPlan, onSelect, isProcessing }: PlanCardProps) => {
  const isCurrent = plan.plan === currentPlan;
  const isDowngrade = PLAN_ORDER.indexOf(plan.plan) < PLAN_ORDER.indexOf(currentPlan);

  return (
    <Card className={cn('flex flex-col', isCurrent && 'ring-2 ring-primary')}>
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between">
          <CardTitle>{PLAN_DISPLAY_NAME[plan.plan] ?? plan.name}</CardTitle>
          {isCurrent && <Badge variant="secondary">Current plan</Badge>}
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-semibold">${plan.priceMonthly}</span>
          <span className="text-sm text-muted-foreground">/ month</span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ul className="flex flex-1 flex-col gap-2 text-sm">
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-500" />
            Up to {plan.limits.maxMembers} workspace member{plan.limits.maxMembers > 1 ? 's' : ''}
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-500" />
            Up to {plan.limits.maxProjects} projects
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-500" />
            Up to {plan.limits.maxMonitors} monitors
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 text-emerald-500" />
            Checks every {plan.limits.minIntervalSeconds}s
          </li>
          {plan.features.map((feature) => (
            <li key={feature} className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-500" />
              {feature}
            </li>
          ))}
        </ul>

        {isCurrent ? (
          <Button className="w-full" variant="outline" disabled>
            Current plan
          </Button>
        ) : plan.plan === 'free' ? (
          <Button className="w-full" variant="outline" disabled>
            Free
          </Button>
        ) : (
          <Button
            className="w-full"
            onClick={() => onSelect(plan)}
            disabled={isProcessing || !plan.paddlePriceId}
          >
            {isDowngrade ? 'Downgrade' : 'Upgrade'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export { PlanCard };
