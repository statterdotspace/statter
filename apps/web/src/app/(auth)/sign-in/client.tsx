import { SignInForm } from '@/features/auth';

const SignInPageClient = () => {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <SignInForm />
    </main>
  );
};

export { SignInPageClient };
