'use client';

import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect } from 'react';
import { Spinner } from '@statter/ui/components/spinner';
import { publicStatusPageApi } from '@/lib/api';

interface SubscriptionActionClientProps {
  action: 'confirm' | 'unsubscribe';
  token: string | null;
}

const COPY = {
  confirm: {
    pending: 'Confirming your subscription…',
    success: 'Subscription confirmed',
    successBody: 'You will receive an update whenever an incident is published.',
    error: 'This confirmation link is no longer valid',
    errorBody: 'It may have already been used. Subscribe again from the status page.',
  },
  unsubscribe: {
    pending: 'Unsubscribing…',
    success: 'You have been unsubscribed',
    successBody: 'You will not receive any further updates from this status page.',
    error: 'We could not process that link',
    errorBody: 'Try the unsubscribe link from a more recent email.',
  },
} as const;

/**
 * Handles the one-click links from subscriber emails. Runs the action once on
 * mount — these links are opened, not submitted.
 */
const SubscriptionActionClient = ({ action, token }: SubscriptionActionClientProps) => {
  const copy = COPY[action];

  const mutation = useMutation({
    mutationFn: (value: string) =>
      action === 'confirm'
        ? publicStatusPageApi.confirmSubscription(value)
        : publicStatusPageApi.unsubscribe(value),
  });

  const { mutate } = mutation;

  useEffect(() => {
    if (token) mutate(token);
  }, [token, mutate]);

  const isError = !token || mutation.isError;

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6 text-center">
        {mutation.isPending || (!mutation.isSuccess && !isError) ? (
          <>
            <Spinner className="mx-auto size-6" />
            <p className="mt-3 text-sm text-neutral-600">{copy.pending}</p>
          </>
        ) : isError ? (
          <>
            <XCircle className="mx-auto size-8 text-rose-500" />
            <h1 className="mt-3 font-semibold">{copy.error}</h1>
            <p className="mt-1 text-sm text-neutral-600">{copy.errorBody}</p>
          </>
        ) : (
          <>
            <CheckCircle2 className="mx-auto size-8 text-emerald-500" />
            <h1 className="mt-3 font-semibold">{copy.success}</h1>
            <p className="mt-1 text-sm text-neutral-600">{copy.successBody}</p>
          </>
        )}
      </div>
    </div>
  );
};

export { SubscriptionActionClient };
