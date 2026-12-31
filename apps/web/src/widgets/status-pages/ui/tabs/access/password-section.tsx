'use client';

import { useStatusPageAccess } from '@/features/status-page';
import { SettingsRow, SettingsSection } from '@/shared/ui/settings-layout';
import { Button } from '@statter/ui/components/button';
import { Input } from '@statter/ui/components/input';

interface PasswordSectionProps {
  form: ReturnType<typeof useStatusPageAccess>['form'];
  statusPage: ReturnType<typeof useStatusPageAccess>['statusPage'];
  clearPassword: ReturnType<typeof useStatusPageAccess>['clearPassword'];
}

const PasswordSection = ({ form, statusPage, clearPassword }: PasswordSectionProps) => {
  const { errors } = form.formState;
  return (
    <SettingsSection
      title="Password"
      description={
        statusPage?.hasPassword
          ? 'A password is set. Enter a new one to replace it, or leave blank to keep it.'
          : 'Choose the password you will share with your customers.'
      }
    >
      <SettingsRow
        label={statusPage?.hasPassword ? 'New password' : 'Password'}
        htmlFor="access-password"
        error={errors.password?.message}
      >
        <Input
          id="access-password"
          type="password"
          autoComplete="new-password"
          {...form.register('password')}
        />
      </SettingsRow>

      {statusPage?.hasPassword ? (
        <SettingsRow
          label="Remove password"
          description="Clears the password and makes the page public again."
          align="end"
        >
          <Button type="button" variant="outline" size="sm" onClick={clearPassword}>
            Remove password and make public
          </Button>
        </SettingsRow>
      ) : null}
    </SettingsSection>
  );
};

export { PasswordSection };
