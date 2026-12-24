'use client';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getTestFailureCode } from '@/entities/instance-settings';
import { getErrorMessage, instanceSettingsApi } from '@/shared/api';

export const useSendTestMail = () => {
  const mutation = useMutation({
    mutationFn: () => instanceSettingsApi.sendTestMail(),
    onSuccess: () => toast.success('Test email sent to your address'),
    onError: (error) => {
      const code = getTestFailureCode(error);
      toast.error(code ? `The test email failed (${code})` : getErrorMessage(error));
    },
  });

  return { send: () => mutation.mutate(), isSending: mutation.isPending };
};
