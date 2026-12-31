import { SignUpForm } from '@/features/auth';

const SignUpPageClient = () => {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <SignUpForm />
    </main>
  );
};

export { SignUpPageClient };
