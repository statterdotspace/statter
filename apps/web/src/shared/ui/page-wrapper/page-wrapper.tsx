import Link from 'next/link';
import { cn } from '@/shared/lib/utils';

export const PageContainer = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  return (
    <main className={cn('flex h-full w-full flex-1 flex-col overflow-y-auto', className)}>
      {children}
    </main>
  );
};

export const PageHeader = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div className="flex flex-col h-12 shrink-0 sm:h-16 border-b bg-background">
    <div
      className={cn(
        'flex shrink-0 bg-background items-center w-full max-w-5xl mx-auto justify-between px-6 h-full',
        className
      )}
    >
      {children}
    </div>
  </div>
);

export const PageTitle = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <h2 className={cn('flex items-center text-lg leading-tight font-semibold', className)}>
    {children}
  </h2>
);

export const PageContent = ({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) => <div className={cn('flex-1 px-6 py-4 w-full max-w-5xl mx-auto', className)}>{children}</div>;

export const PageDescription = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => <p className={cn('text-sm text-muted-foreground', className)}>{children}</p>;

export const DocLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link
    href={href}
    className="font-medium text-foreground underline decoration-neutral-300 underline-offset-2 transition-colors hover:decoration-foreground"
  >
    {children}
  </Link>
);
