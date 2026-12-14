'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { INSTANCE_CONFIG_QUERY_KEY } from '@/entities/instance';
import { licenseKeys } from '@/entities/license';
import { getErrorMessage, licenseApi } from '@/shared/api';

interface UseActivateLicenseOptions {
  onActivated?: () => void;
}

const OTP_LENGTH = 6;

export const useActivateLicense = ({ onActivated }: UseActivateLicenseOptions = {}) => {
  const queryClient = useQueryClient();
  const [licenseKey, setLicenseKey] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);

  const requestCode = useMutation({
    mutationFn: () => licenseApi.requestVerification(),
    onSuccess: () => {
      setCodeSent(true);
      toast.success('We emailed you a verification code');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const activate = useMutation({
    mutationFn: () => licenseApi.activate({ licenseKey: licenseKey.trim(), code }),
    onSuccess: async (status) => {
      queryClient.setQueryData(licenseKeys.status(), status);
      await queryClient.invalidateQueries({ queryKey: INSTANCE_CONFIG_QUERY_KEY });
      toast.success('License activated');
      reset();
      onActivated?.();
    },
    onError: (error) => {
      setCode('');
      toast.error(getErrorMessage(error));
    },
  });

  const reset = () => {
    setLicenseKey('');
    setCode('');
    setCodeSent(false);
  };

  return {
    licenseKey,
    setLicenseKey,
    code,
    setCode,
    codeSent,
    canRequestCode: licenseKey.trim().length > 0,
    canActivate: codeSent && code.length === OTP_LENGTH,
    otpLength: OTP_LENGTH,
    requestCode: () => requestCode.mutate(),
    isRequestingCode: requestCode.isPending,
    activate: () => activate.mutate(),
    isActivating: activate.isPending,
    reset,
  };
};
