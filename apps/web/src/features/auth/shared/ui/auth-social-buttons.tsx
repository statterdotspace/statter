import { Globe } from 'lucide-react';
import { Button } from '@statter/ui/components/button';
import { useInstanceConfig } from '@/entities/instance';
import { GoogleIcon } from '@/shared/ui/icons';
import { Separator } from '@statter/ui/components/separator';

interface AuthSocialButtonsProps {
  googleAuthUrl: string | null;
  githubAuthUrl: string | null;
}

const AuthSocialButtons = ({ googleAuthUrl, githubAuthUrl }: AuthSocialButtonsProps) => {
  const { config } = useInstanceConfig();
  const { google, github } = config.oauthProviders;

  if (!google && !github) return null;

  return (
    <>
      <div className="flex items-center gap-4 py-3">
        <Separator className="flex-1" />
        <p className="text-tiny text-neutral-500">OR CONTINUE WITH</p>
        <Separator className="flex-1" />
      </div>

      <div className="grid grid-cols-1 gap-2">
        {google ? (
          <Button
            variant="outline"
            className="w-full justify-center gap-2"
            disabled={!googleAuthUrl}
            onClick={() => {
              if (googleAuthUrl) {
                window.location.href = googleAuthUrl;
              }
            }}
          >
            <GoogleIcon width={18} height={18} />
            Google
          </Button>
        ) : null}
        {github ? (
          <Button
            variant="outline"
            className="w-full justify-center gap-2"
            disabled={!githubAuthUrl}
            onClick={() => {
              if (githubAuthUrl) {
                window.location.href = githubAuthUrl;
              }
            }}
          >
            <Globe className="size-4.5" />
            GitHub
          </Button>
        ) : null}
      </div>
    </>
  );
};

export { AuthSocialButtons };
