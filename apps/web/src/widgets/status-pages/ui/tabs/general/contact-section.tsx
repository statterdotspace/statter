'use client';

import { useStatusPageGeneral } from '@/features/status-page';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';

interface ContactSectionProps {
  form: ReturnType<typeof useStatusPageGeneral>['form'];
}

const ContactSection = ({ form }: ContactSectionProps) => {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact</CardTitle>
        <CardDescription>Where visitors go when they need a human.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="general-support">Support URL</Label>
          <Input
            id="general-support"
            placeholder="https://example.com/support"
            {...form.register('supportUrl')}
          />
          {errors.supportUrl ? (
            <p className="text-destructive text-xs">{errors.supportUrl.message}</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1">
          <Label htmlFor="general-email">Contact email</Label>
          <Input
            id="general-email"
            placeholder="status@example.com"
            {...form.register('contactEmail')}
          />
          {errors.contactEmail ? (
            <p className="text-destructive text-xs">{errors.contactEmail.message}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
};

export { ContactSection };
