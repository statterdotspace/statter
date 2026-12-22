import { Suspense } from 'react';
import { SignUpPageClient } from './client';
import type { Metadata } from 'next';
import { NO_INDEX_PAGE } from '@/shared/config';
import { InstanceConfigBoundary } from '@/app/providers/instance-config-boundary';

export const metadata: Metadata = {
  title: 'Sign up',
  ...NO_INDEX_PAGE,
};

export default function SignUpPage() {
  return (
    <InstanceConfigBoundary>
      <Suspense>
        <SignUpPageClient />;
      </Suspense>
    </InstanceConfigBoundary>
  );
}
