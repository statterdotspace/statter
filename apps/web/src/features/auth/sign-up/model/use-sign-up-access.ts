'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useInstanceConfig } from '@/entities/instance';
import { ROUTES } from '@/shared/config';

interface UseSignUpAccessParams {
  redirectTarget?: string | null;
}

/**
 * On a self-hosted instance with closed registration the sign-up page leads to sign-in.
 * A redirect target means the visitor follows an invitation, which the API still allows.
 */
const useSignUpAccess = ({ redirectTarget }: UseSignUpAccessParams = {}) => {
  const router = useRouter();
  const { canRegister } = useInstanceConfig();
  const isBlocked = !canRegister && !redirectTarget;

  useEffect(() => {
    if (isBlocked) router.replace(ROUTES.SIGN_IN);
  }, [isBlocked, router]);

  return { isBlocked };
};

export { useSignUpAccess };
