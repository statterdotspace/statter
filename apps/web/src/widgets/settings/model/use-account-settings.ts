'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { authApi } from '@/shared/api';
import { ROUTES, WORKSPACE_COOKIE_NAME } from '@/shared/config';
import {
  browserTimezone,
  createDateFormatter,
  listTimezones,
  timezoneOffsetLabel,
} from '@/shared/lib/date';
import { confirmPasswordChangeSchema, updateProfileSchema } from '@/entities';
import type { User } from '@/entities';
import type { useProfileSettings } from '@/features/user';

type ProfileSettingsHook = ReturnType<typeof useProfileSettings>;
type UpdateProfileForm = z.infer<typeof updateProfileSchema>;
type ConfirmPasswordForm = z.infer<typeof confirmPasswordChangeSchema>;

/** Form state and handlers of the profile page; the widget only renders them. */
const useAccountSettings = (user: User | undefined, hooks: ProfileSettingsHook) => {
  const router = useRouter();
  const [codeSent, setCodeSent] = useState(false);

  const profileForm = useForm<UpdateProfileForm>({
    resolver: zodResolver(updateProfileSchema),
    values: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      // A user who has never picked a zone sees the browser's, not UTC.
      timezone: user?.timezone || browserTimezone(),
    },
  });

  const selectedTimezone = profileForm.watch('timezone');

  // ~400 zones, each needing an `Intl` lookup for its offset — build once.
  const timezoneOptions = useMemo(
    () =>
      listTimezones().map((zone) => {
        const offset = timezoneOffsetLabel(zone);
        return {
          value: zone,
          label: offset ? `${zone} (${offset})` : zone,
          keywords: zone.replace(/[_/]/g, ' '),
        };
      }),
    []
  );

  // "Right now it is 22:30" is the fastest way to confirm the right zone.
  const timezonePreview = useMemo(
    () => createDateFormatter(selectedTimezone).dateTime(new Date()),
    [selectedTimezone]
  );

  const passwordForm = useForm<ConfirmPasswordForm>({
    resolver: zodResolver(confirmPasswordChangeSchema),
    defaultValues: { code: '', newPassword: '', confirmPassword: '' },
  });

  const handleProfileSubmit = profileForm.handleSubmit(async (values) => {
    await hooks.updateProfileMutation.mutateAsync({
      firstName: values.firstName,
      lastName: values.lastName ?? null,
      timezone: values.timezone,
    });
  });

  const handleRequestPasswordChange = async () => {
    await hooks.requestPasswordChangeMutation.mutateAsync();
    setCodeSent(true);
  };

  const handleConfirmPasswordChange = passwordForm.handleSubmit(async (values) => {
    await hooks.confirmPasswordChangeMutation.mutateAsync({
      code: values.code,
      newPassword: values.newPassword,
    });
    passwordForm.reset();
    setCodeSent(false);
  });

  const cancelPasswordChange = () => setCodeSent(false);

  const handleToggleTwoFactor = async (enabled: boolean) => {
    await hooks.toggleTwoFactorMutation.mutateAsync(enabled);
  };

  const handleSignOut = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    router.push(ROUTES.SIGN_IN);
    router.refresh();
  };

  const handleDeleteAccount = async () => {
    try {
      await hooks.deleteAccountMutation.mutateAsync();
      document.cookie = `${WORKSPACE_COOKIE_NAME}=;path=/;max-age=0;samesite=lax`;
      router.push(ROUTES.SIGN_IN);
      router.refresh();
    } catch {
      // Mutation hook handles toast errors.
    }
  };

  return {
    codeSent,
    profileForm,
    selectedTimezone,
    timezoneOptions,
    timezonePreview,
    passwordForm,
    handleProfileSubmit,
    handleRequestPasswordChange,
    handleConfirmPasswordChange,
    cancelPasswordChange,
    handleToggleTwoFactor,
    handleSignOut,
    handleDeleteAccount,
  };
};

export { useAccountSettings };
