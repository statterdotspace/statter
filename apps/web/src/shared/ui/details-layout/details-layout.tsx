import { cn } from '@/shared/lib/utils';

/**
 * The issue-view grid shared by every details page (incident, monitor): a
 * wide content column and a narrow property panel. On small screens the panel
 * follows the title (`aside` slot first in the flow after `header`); from `lg`
 * it sticks to the right of the content.
 */
const DetailsLayout = ({
  header,
  aside,
  children,
  className,
}: {
  header: React.ReactNode;
  aside: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      'grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_300px]',
      className
    )}
  >
    <div className="min-w-0 lg:col-start-1 lg:row-start-1">{header}</div>
    <aside className="min-w-0 border-y border-border py-4 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:border-y-0 lg:border-l lg:py-0 lg:pl-6">
      {aside}
    </aside>
    <div className="min-w-0 lg:col-start-1 lg:row-start-2">{children}</div>
  </div>
);

/**
 * A flat block of the content column: a small title line with optional
 * description and action, then the content — no card, sections are told
 * apart by a hairline above each one.
 */
const DetailsSection = ({
  title,
  description,
  action,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <section
    className={cn('space-y-3 border-t border-border pt-5 first:border-t-0 first:pt-0', className)}
  >
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
      <div className="min-w-0 space-y-0.5">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
          {title}
        </h2>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
    {children}
  </section>
);

export { DetailsLayout, DetailsSection };
