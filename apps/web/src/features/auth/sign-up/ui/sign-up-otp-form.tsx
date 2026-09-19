import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@statter/ui/components/button';
import { Input } from '@statter/ui/components/input';
import { Label } from '@statter/ui/components/label';
import type { OtpSchema } from '@/entities';

interface SignUpOtpFormProps {
  form: UseFormReturn<OtpSchema>;
  isPending: boolean;
  onSubmit: (event?: React.BaseSyntheticEvent) => void;
  onBack: () => void;
}

const SignUpOtpForm = ({ form, isPending, onSubmit, onBack }: SignUpOtpFormProps) => {
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 p-1">
      <div className="flex flex-col gap-1">
        <Label htmlFor="sign-up-otp-code">Verification code</Label>
        <Input id="sign-up-otp-code" placeholder="Enter 6-digit code" {...form.register('code')} />
        {form.formState.errors.code?.message ? (
          <p className="px-1 text-xs text-red-600">{form.formState.errors.code.message}</p>
        ) : null}
      </div>

      <Button className="w-full" type="submit" disabled={isPending}>
        {isPending ? 'Verifying...' : 'Verify code'}
      </Button>
      <Button type="button" variant="outline" className="w-full" onClick={onBack}>
        Back to sign up
      </Button>
    </form>
  );
};

export { SignUpOtpForm };
