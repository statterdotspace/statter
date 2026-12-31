'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authApi } from '@/shared/api';
import { ROUTES } from '@/shared/config';
import { AuthHeader } from '../../shared/ui/auth-header';
import { AuthSocialButtons } from '../../shared/ui/auth-social-buttons';
import { SignUpCredentialsForm } from './sign-up-credentials-form';
import { SignUpOtpForm } from './sign-up-otp-form';
import { useSignUpAccess } from '../model/use-sign-up-access';
import { useSignUpForm } from '../model/use-sign-up-form';

const SignUpForm = () => {
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect');
  const {
    form,
    otpForm,
    isPending,
    isOtpStage,
    mailConfigured,
    otpEmail,
    handleSubmit,
    handleOtpSubmit,
    resetOtpStage,
  } = useSignUpForm({ redirectTarget });

  const { isBlocked } = useSignUpAccess({ redirectTarget });

  const googleAuthUrl = authApi.getGoogleAuthUrl();
  const githubAuthUrl = authApi.getGithubAuthUrl();

  if (isBlocked) return null;

  return (
    <div className="relative z-10 w-full max-w-sm">
      <AuthHeader
        title={isOtpStage ? 'Verify your email' : 'Welcome!'}
        subtitle={
          isOtpStage
            ? mailConfigured
              ? `Enter the 6-digit code sent to ${otpEmail}`
              : 'Ask the instance owner for your verification code (shown on the Members page).'
            : 'Sign up to check your uptime'
        }
      />

      {!isOtpStage ? (
        <SignUpCredentialsForm form={form} isPending={isPending} onSubmit={handleSubmit} />
      ) : (
        <SignUpOtpForm
          form={otpForm}
          isPending={isPending}
          onSubmit={handleOtpSubmit}
          onBack={resetOtpStage}
        />
      )}

      {!isOtpStage ? (
        <AuthSocialButtons googleAuthUrl={googleAuthUrl} githubAuthUrl={githubAuthUrl} />
      ) : null}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link
          className="font-medium text-primary"
          href={
            redirectTarget
              ? `${ROUTES.SIGN_IN}?redirect=${encodeURIComponent(redirectTarget)}`
              : ROUTES.SIGN_IN
          }
        >
          Sign In
        </Link>
      </p>
    </div>
  );
};

export { SignUpForm };
