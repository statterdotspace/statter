import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/**
 * The "issue view" side panel: a titled group of `label — value` rows with no
 * card around them. Rows are dense, labels muted, values left-aligned so a
 * column of them reads like a form. Interactive values (selects, links, copy
 * buttons) bring their own hover; the row only tints itself.
 */

const PropertySection = ({
  title,
  action,
  children,
  className,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <section className={cn('space-y-1', className)}>
    {title || action ? (
      <div className="flex h-7 items-center justify-between gap-2 px-2">
        {title ? <h3 className="text-xs font-medium text-muted-foreground">{title}</h3> : <span />}
        {action}
      </div>
    ) : null}
    {children}
  </section>
);

const PropertyList = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => <dl className={cn('flex flex-col', className)}>{children}</dl>;

const PropertyRow = ({
  label,
  icon: Icon,
  children,
  className,
}: {
  label: string;
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      'group/property grid min-h-8 grid-cols-[7rem_minmax(0,1fr)] items-center gap-2 rounded-md px-2 text-xs transition-colors hover:bg-muted/50',
      className
    )}
  >
    <dt className="flex min-w-0 items-center gap-2 text-muted-foreground">
      {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
      <span className="truncate" title={label}>
        {label}
      </span>
    </dt>
    <dd className="flex min-w-0 items-center text-foreground">{children}</dd>
  </div>
);

/**
 * A select trigger that looks like plain text until hovered — drop it into a
 * `PropertyRow` value. Pairs with `SelectTrigger` from `@statter/ui`. A
 * disabled trigger reads as a plain value instead of a dimmed control.
 */
const propertyTriggerClass =
  '-mx-1.5 h-7 w-[calc(100%+0.75rem)] min-w-0 border-transparent bg-transparent px-1.5 shadow-none hover:bg-muted data-popup-open:bg-muted dark:bg-transparent dark:hover:bg-muted [&>svg:last-child]:opacity-0 group-hover/property:[&>svg:last-child]:opacity-100 disabled:cursor-default disabled:opacity-100 disabled:hover:bg-transparent disabled:[&>svg:last-child]:hidden';

export { PropertyList, PropertyRow, PropertySection, propertyTriggerClass };
