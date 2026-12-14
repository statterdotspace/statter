'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { licenseKeys } from '@/entities/license';
import { getErrorMessage, licenseApi } from '@/shared/api';

export const useRefreshLicense = () => {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => licenseApi.validate(),
    onSuccess: async (status) => {
      queryClient.setQueryData(licenseKeys.status(), status);
      if (status.lastValidationError) {
        toast.error(`License check failed (${status.lastValidationError})`);
      } else {
        toast.success('License checked');
      }
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return { refresh: () => mutation.mutate(), isRefreshing: mutation.isPending };
};
