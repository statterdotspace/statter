import { Logotype } from '@/shared/ui/logotype';

interface AuthHeaderProps {
  title: string;
  subtitle: string;
}

const AuthHeader = ({ title, subtitle }: AuthHeaderProps) => {
  return (
    <div className="mb-6 flex flex-col items-center text-center">
      <Logotype mode="dark" className="size-9 rounded-md" />
      <h2 className="mt-4 text-lg font-semibold tracking-tight text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
};

export { AuthHeader };
