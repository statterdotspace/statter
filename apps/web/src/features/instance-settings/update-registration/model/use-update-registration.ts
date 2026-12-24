'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSyncInstanceSettings } from '@/entities/instance-settings';
import { getErrorMessage, instanceSettingsApi } from '@/shared/api';

export const useUpdateRegistration = () => {
  const sync = useSyncInstanceSettings();

  const mutation = useMutation({
    mutationFn: (registrationOpen: boolean) =>
      instanceSettingsApi.updateRegistration({ registrationOpen }),
    onSuccess: async (settings) => {
      await sync(settings);
      toast.success(settings.registrationOpen ? 'Registration opened' : 'Registration closed');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return { setOpen: (open: boolean) => mutation.mutate(open), isSaving: mutation.isPending };
};
