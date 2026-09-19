'use client';

import { useStatusPageAccess } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Textarea } from '@statter/ui/components/textarea';

interface AllowedNetworksSectionProps {
  form: ReturnType<typeof useStatusPageAccess>['form'];
}

const AllowedNetworksSection = ({ form }: AllowedNetworksSectionProps) => {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Allowed networks</CardTitle>
        <CardDescription>
          One address or CIDR range per line, for example 203.0.113.7 or 203.0.113.0/24.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <Textarea
          className="min-h-32 font-mono text-xs"
          placeholder={'203.0.113.0/24\n2001:db8::/32'}
          {...form.register('ipAllowlist')}
        />
        {errors.ipAllowlist ? (
          <p className="text-destructive text-xs">{errors.ipAllowlist.message}</p>
        ) : null}
      </CardContent>
    </Card>
  );
};

export { AllowedNetworksSection };
