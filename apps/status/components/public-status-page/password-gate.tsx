'use client';

import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Input, Label } from '@statter/ui/components';
import { cn } from '@statter/ui/lib/utils';
import type { StatusPageAccessInfo } from '@/lib/status-page';
import { getErrorMessage, publicStatusPageApi } from '@/lib/api';

interface PasswordGateProps {
  slug: string;
  access: StatusPageAccessInfo;
}

/**
 * Shown instead of the page when it is password protected. Unlocking sets an
 * HTTP-only cookie server-side, so a refresh is all that is needed afterwards.
 */
const PasswordGate = ({ slug, access }: PasswordGateProps) => {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const isDark = access.defaultTheme === 'dark';

  const mutation = useMutation({
    mutationFn: () => publicStatusPageApi.unlock(slug, password),
    onSuccess: () => router.refresh(),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <div
      className={cn(
        'flex min-h-screen items-center justify-center px-4',
        isDark ? 'bg-neutral-950 text-neutral-100' : 'bg-neutral-50 text-neutral-900'
      )}
    >
      <form
        className={cn(
          'w-full max-w-sm rounded-xl border p-6',
          isDark ? 'border-neutral-800 bg-neutral-900' : 'border-neutral-200 bg-white'
        )}
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          {access.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={access.logoUrl} alt={access.name} className="h-8 w-auto object-contain" />
          ) : (
            <KeyRound className="size-6" />
          )}
          <h1 className="text-lg font-semibold">{access.name}</h1>
          <p className={cn('text-sm', isDark ? 'text-neutral-400' : 'text-neutral-600')}>
            This status page is password protected.
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-1">
          <Label htmlFor="status-password">Password</Label>
          <Input
            id="status-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <Button
          type="submit"
          className="mt-4 w-full"
          disabled={!password || mutation.isPending}
          style={access.brandColor ? { backgroundColor: access.brandColor } : undefined}
        >
          {mutation.isPending ? 'Unlocking...' : 'View status'}
        </Button>
      </form>
    </div>
  );
};

export { PasswordGate };
