import { Suspense } from 'react';
import { SignUpPageClient } from './client';
import type { Metadata } from 'next';
import { NO_INDEX_PAGE } from '@/shared/config';

export const metadata: Metadata = {
  title: 'Sign up',
  ...NO_INDEX_PAGE,
};

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUpPageClient />;
    </Suspense>
  );
}
