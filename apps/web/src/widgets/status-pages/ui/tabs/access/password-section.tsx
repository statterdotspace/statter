'use client';

import { useStatusPageAccess } from '@/features/status-page';
import { Button } from '@statter/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@statter/ui/components/card';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';

interface PasswordSectionProps {
  form: ReturnType<typeof useStatusPageAccess>['form'];
  statusPage: ReturnType<typeof useStatusPageAccess>['statusPage'];
  clearPassword: ReturnType<typeof useStatusPageAccess>['clearPassword'];
}

const PasswordSection = ({ form, statusPage, clearPassword }: PasswordSectionProps) => {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>
          {statusPage?.hasPassword
            ? 'A password is set. Enter a new one to replace it, or leave blank to keep it.'
            : 'Choose the password you will share with your customers.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="access-password">
            {statusPage?.hasPassword ? 'New password' : 'Password'}
          </Label>
          <Input
            id="access-password"
            type="password"
            autoComplete="new-password"
            {...form.register('password')}
          />
          {errors.password ? (
            <p className="text-destructive text-xs">{errors.password.message}</p>
          ) : null}
        </div>

        {statusPage?.hasPassword ? (
          <div>
            <Button type="button" variant="outline" size="sm" onClick={clearPassword}>
              Remove password and make public
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};

export { PasswordSection };
