'use client';

import { Combobox } from '@statter/ui/components/combobox-select';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Field, FieldLabel } from '@statter/ui/components';
import {
  useConfirmationPolicy,
  type ConfirmationPolicyValue,
} from '../model/use-confirmation-policy';

/**
 * Multi-region confirmation rule. One region seeing a failure is often the
 * route to that region, not the service — this is where a workspace says how
 * many must agree before anyone's phone rings.
 */
const ConfirmationPolicyCard = () => {
  const policy = useConfirmationPolicy();

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-base font-semibold">Failure confirmation</CardTitle>
        <CardDescription>
          How many regions must independently see a monitor down before an incident opens. The rule
          is always capped by the number of regions a monitor is checked from.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-2">
        <Field className="max-w-xs">
          <FieldLabel htmlFor="confirmation-policy">Regions required</FieldLabel>
          <Combobox
            id="confirmation-policy"
            options={policy.options}
            value={policy.value}
            disabled={policy.isLoading || policy.isSaving}
            onValueChange={(value) => policy.save(value as ConfirmationPolicyValue)}
          />
        </Field>

        <p className="text-sm text-neutral-500">{policy.description}</p>

        {policy.isSingleRegionPlan ? (
          <p className="text-sm text-neutral-500">
            Your plan checks each monitor from a single region, so this rule has nothing to confirm
            yet — multi-region monitoring is available from the Business plan.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};

export { ConfirmationPolicyCard };
