'use client';

import { LogOut, Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@statter/ui/components/alert-dialog';
import { Button } from '@statter/ui/components/button';
import { Combobox } from '@statter/ui/components/combobox-select';
import { Input } from '@statter/ui/components/input';
import { Skeleton } from '@statter/ui/components/skeleton';
import { Switch } from '@statter/ui/components/switch';
import {
  SettingsFooter,
  SettingsRow,
  SettingsSection,
  SettingsSkeleton,
} from '@/shared/ui/settings-layout';
import type { User } from '@/entities';
import type { useProfileSettings } from '@/features/user';
import { useAccountSettings } from '../model/use-account-settings';

type ProfileSettingsHook = ReturnType<typeof useProfileSettings>;

interface AccountSettingsProps {
  user: User | undefined;
  isLoading: boolean;
  hooks: ProfileSettingsHook;
}

const AccountSettings = ({ user, isLoading, hooks }: AccountSettingsProps) => {
  const account = useAccountSettings(user, hooks);
  const { profileForm, passwordForm } = account;
  const profileErrors = profileForm.formState.errors;
  const passwordErrors = passwordForm.formState.errors;

  return (
    <div className="flex flex-col gap-8 pb-4">
      {isLoading ? (
        <SettingsSkeleton sections={[3]} />
      ) : (
        <form id="profile-name-form" onSubmit={account.handleProfileSubmit} className="space-y-3">
          <SettingsSection
            title="Profile"
            description="Your name and the timezone every date in the app is shown in."
          >
            <SettingsRow
              label="First name"
              htmlFor="firstName"
              error={profileErrors.firstName?.message}
            >
              <Input
                id="firstName"
                placeholder="First name"
                {...profileForm.register('firstName')}
              />
            </SettingsRow>
            <SettingsRow label="Last name" htmlFor="lastName">
              <Input id="lastName" placeholder="Last name" {...profileForm.register('lastName')} />
            </SettingsRow>
            <SettingsRow
              label="Timezone"
              htmlFor="timezone"
              description={
                <>
                  Dates, incident timelines and charts are rendered in this zone. Right now it is{' '}
                  <span className="text-foreground/80 tabular-nums">{account.timezonePreview}</span>{' '}
                  there.
                </>
              }
              error={profileErrors.timezone?.message}
            >
              <Combobox
                id="timezone"
                options={account.timezoneOptions}
                placeholder="Select a timezone"
                searchPlaceholder="Search timezones..."
                emptyState="No timezone found."
                className="min-h-8 mb-0 max-h-8 shadow-xs"
                value={account.selectedTimezone ?? null}
                onValueChange={(value) =>
                  profileForm.setValue('timezone', value, { shouldDirty: true })
                }
              />
            </SettingsRow>
          </SettingsSection>
          <SettingsFooter>
            <Button type="submit" disabled={hooks.updateProfileMutation.isPending}>
              {hooks.updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </SettingsFooter>
        </form>
      )}

      <SettingsSection title="Security" description="How you sign in and prove it is you.">
        <SettingsRow
          label="Password"
          description="We will send a verification code to your email to confirm the change."
          align="end"
        >
          {account.codeSent ? (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={account.cancelPasswordChange}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="password-change-form"
                disabled={hooks.confirmPasswordChangeMutation.isPending}
              >
                {hooks.confirmPasswordChangeMutation.isPending ? 'Changing...' : 'Change Password'}
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              onClick={account.handleRequestPasswordChange}
              disabled={hooks.requestPasswordChangeMutation.isPending}
            >
              {hooks.requestPasswordChangeMutation.isPending
                ? 'Sending...'
                : 'Send verification code'}
            </Button>
          )}
        </SettingsRow>
        {account.codeSent ? (
          <form
            id="password-change-form"
            onSubmit={account.handleConfirmPasswordChange}
            className="divide-y divide-border bg-muted/20"
          >
            <SettingsRow
              label="Verification code"
              htmlFor="otp-code"
              error={passwordErrors.code?.message}
            >
              <Input
                id="otp-code"
                placeholder="6-digit code"
                maxLength={6}
                {...passwordForm.register('code')}
              />
            </SettingsRow>
            <SettingsRow
              label="New password"
              htmlFor="new-password"
              error={passwordErrors.newPassword?.message}
            >
              <Input
                id="new-password"
                type="password"
                placeholder="Min 8 characters"
                {...passwordForm.register('newPassword')}
              />
            </SettingsRow>
            <SettingsRow
              label="Confirm password"
              htmlFor="confirm-password"
              error={passwordErrors.confirmPassword?.message}
            >
              <Input
                id="confirm-password"
                type="password"
                placeholder="Repeat new password"
                {...passwordForm.register('confirmPassword')}
              />
            </SettingsRow>
          </form>
        ) : null}

        <SettingsRow
          label="Email address"
          description="Your current email address. To change it, contact us."
        >
          {isLoading ? (
            <Skeleton className="h-9 w-full rounded-lg" />
          ) : (
            <div className="flex items-center gap-2">
              <Input
                value={user?.email ?? ''}
                disabled
                className="min-w-0 flex-1"
                readOnly
                aria-label="Email address"
              />
              <a
                href="mailto:support@statter.io"
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium transition-colors hover:bg-muted"
              >
                Contact us
              </a>
            </div>
          )}
        </SettingsRow>

        <SettingsRow
          label="Two-factor authentication"
          htmlFor="two-factor"
          description="Add an extra layer of security — you will receive a verification code by email on each login."
          align="end"
        >
          <span className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {user?.isTwoFactorEnabled ? 'Enabled' : 'Disabled'}
            </span>
            <Switch
              id="two-factor"
              checked={user?.isTwoFactorEnabled ?? false}
              disabled={isLoading || hooks.toggleTwoFactorMutation.isPending}
              onCheckedChange={account.handleToggleTwoFactor}
            />
          </span>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Session">
        <SettingsRow
          label="Sign out"
          description="Sign out from your account on this device."
          align="end"
        >
          <Button variant="outline" onClick={account.handleSignOut}>
            <LogOut className="size-4" />
            Sign Out
          </Button>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Danger zone">
        <SettingsRow
          label={<span className="text-destructive">Delete account</span>}
          align="end"
          description="Permanently delete your account and all associated data. This action cannot be undone."
        >
          <AlertDialog>
            <AlertDialogTrigger
              render={
                <Button
                  type="button"
                  variant="destructive"
                  disabled={hooks.deleteAccountMutation.isPending}
                />
              }
            >
              <>
                <Trash2 className="size-4" />
                {hooks.deleteAccountMutation.isPending ? 'Deleting...' : 'Delete Account'}
              </>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. Your account and all data will be permanently
                  deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={hooks.deleteAccountMutation.isPending}>
                  Cancel
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={account.handleDeleteAccount}
                  disabled={hooks.deleteAccountMutation.isPending}
                >
                  {hooks.deleteAccountMutation.isPending ? 'Deleting...' : 'Delete Account'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </SettingsRow>
      </SettingsSection>
    </div>
  );
};

export { AccountSettings };
