'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { INSTANCE_CONFIG_QUERY_KEY } from '@/entities/instance';
import { licenseKeys } from '@/entities/license';
import { getErrorMessage, licenseApi } from '@/shared/api';

const OTP_LENGTH = 6;

export const useDeactivateLicense = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);

  const close = () => {
    setOpen(false);
    setCode('');
    setCodeSent(false);
  };

  const requestCode = useMutation({
    mutationFn: () => licenseApi.requestVerification(),
    onSuccess: () => {
      setCodeSent(true);
      toast.success('We emailed you a verification code');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const deactivate = useMutation({
    mutationFn: () => licenseApi.deactivate({ code }),
    onSuccess: async (status) => {
      queryClient.setQueryData(licenseKeys.status(), status);
      await queryClient.invalidateQueries({ queryKey: INSTANCE_CONFIG_QUERY_KEY });
      toast.success('License deactivated');
      close();
    },
    onError: (error) => {
      setCode('');
      toast.error(getErrorMessage(error));
    },
  });

  return {
    open,
    setOpen: (next: boolean) => (next ? setOpen(true) : close()),
    code,
    setCode,
    codeSent,
    otpLength: OTP_LENGTH,
    canDeactivate: codeSent && code.length === OTP_LENGTH,
    requestCode: () => requestCode.mutate(),
    isRequestingCode: requestCode.isPending,
    deactivate: () => deactivate.mutate(),
    isDeactivating: deactivate.isPending,
  };
};
