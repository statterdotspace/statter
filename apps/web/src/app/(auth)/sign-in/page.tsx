import { Suspense } from 'react';
import { SignInPageClient } from './client';
import type { Metadata } from 'next';
import { NO_INDEX_PAGE } from '@/shared/config';

export const metadata: Metadata = {
  title: 'Sign in',
  ...NO_INDEX_PAGE,
};

export default function SignInPage() {
  return (
    <Suspense>
      <SignInPageClient />;
    </Suspense>
  );
}
