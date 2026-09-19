import { cn } from '@/shared/lib/utils';

export const PageContainer = ({ children }: { children: React.ReactNode }) => {
  return <main className="flex h-full w-full flex-1 flex-col overflow-y-auto">{children}</main>;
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

export const PageTitle = ({ children }: { children: React.ReactNode }) => (
  <h2 className="flex items-center text-lg leading-tight font-semibold">{children}</h2>
);

export const PageContent = ({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) => <div className={cn('flex-1 px-6 py-4 w-full max-w-5xl mx-auto', className)}>{children}</div>;
