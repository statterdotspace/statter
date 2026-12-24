'use client';

import { useState } from 'react';

/**
 * Current-password confirmation for sensitive changes. The field is shown when the form already
 * touches sensitive values, or once the API asks for it (403), and the password is only sent then.
 */
export const usePasswordConfirmation = () => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [requested, setRequested] = useState(false);

  return {
    currentPassword,
    setCurrentPassword,
    /** The API rejected the last request for want of a (correct) password. */
    requested,
    request: () => setRequested(true),
    reset: () => {
      setCurrentPassword('');
      setRequested(false);
    },
  };
};
