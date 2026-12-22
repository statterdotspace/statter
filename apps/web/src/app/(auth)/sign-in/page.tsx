import { Suspense } from 'react';
import { SignInPageClient } from './client';
import type { Metadata } from 'next';
import { NO_INDEX_PAGE } from '@/shared/config';
import { InstanceConfigBoundary } from '@/app/providers/instance-config-boundary';

export const metadata: Metadata = {
  title: 'Sign in',
  ...NO_INDEX_PAGE,
};

export default function SignInPage() {
  return (
    <InstanceConfigBoundary>
      <Suspense>
        <SignInPageClient />;
      </Suspense>
    </InstanceConfigBoundary>
  );
}
