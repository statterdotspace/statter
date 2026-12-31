import type { LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Skeleton } from '@statter/ui/components/skeleton';

/**
 * The settings-page grammar (Jira / Plane project settings): a titled group
 * of dense rows, each with its label and hint on the left and the control on
 * the right. Rows are split by hairlines inside one thin frame — no card
 * header, no shadow. Sections stack with plain spacing between them.
 */

const SettingsSection = ({
  title,
  description,
  action,
  flush = false,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  /** Render the children as they are, without the framed row list. */
  flush?: boolean;
  /** Optional with `flush`: a bare section is just a title line with its actions. */
  children?: React.ReactNode;
  className?: string;
}) => (
  <section className={cn('space-y-3', className)}>
    <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
      <div className="min-w-0 space-y-0.5">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
          {title}
        </h2>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
    {flush ? (
      children
    ) : (
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {children}
      </div>
    )}
  </section>
);

interface SettingsRowProps {
  label: React.ReactNode;
  description?: React.ReactNode;
  /** Points the label at the control's id. */
  htmlFor?: string;
  error?: React.ReactNode;
  /**
   * `inline` — control in a right column; `stacked` — control below the label,
   * for wide inputs (textareas, code, lists).
   */
  layout?: 'inline' | 'stacked';
  /** `end` pushes a compact control (switch, button) to the right edge. */
  align?: 'stretch' | 'end';
  /** Render the whole row as a `<label>` — for switches and checkboxes, so the row toggles them. */
  asLabel?: boolean;
  children?: React.ReactNode;
  className?: string;
}

const SettingsRow = ({
  label,
  description,
  htmlFor,
  error,
  layout = 'inline',
  align = 'stretch',
  asLabel = false,
  children,
  className,
}: SettingsRowProps) => {
  const Root = asLabel ? 'label' : 'div';
  const Label = htmlFor && !asLabel ? 'label' : asLabel ? 'span' : 'p';
  // A `<label>` only takes phrasing content, so its wrappers become spans.
  const Box = asLabel ? 'span' : 'div';

  return (
    <Root
      className={cn(
        'grid gap-x-6 gap-y-2 px-3 py-3',
        asLabel && 'cursor-pointer transition-colors hover:bg-muted/40',
        layout === 'inline' &&
          (align === 'end'
            ? 'grid-cols-[minmax(0,1fr)_auto] items-center'
            : 'sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] sm:items-center'),
        className
      )}
    >
      <Box className="block min-w-0 space-y-0.5">
        <Label
          {...(htmlFor && !asLabel ? { htmlFor } : {})}
          className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground"
        >
          {label}
        </Label>
        {description ? (
          <span className="block text-xs text-muted-foreground">{description}</span>
        ) : null}
      </Box>
      {children !== undefined || error ? (
        <Box className={cn('block min-w-0 space-y-1', align === 'end' && 'flex justify-end')}>
          {children}
          {error ? <span className="block text-xs text-destructive">{error}</span> : null}
        </Box>
      ) : null}
    </Root>
  );
};

/**
 * One option of a single-choice setting, as a row of the section frame: icon,
 * label and hint on the left, a radio mark on the right.
 */
const SettingsChoice = ({
  label,
  description,
  icon: Icon,
  selected,
  disabled = false,
  onSelect,
  className,
}: {
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  className?: string;
}) => (
  <button
    type="button"
    aria-pressed={selected}
    disabled={disabled}
    onClick={onSelect}
    className={cn(
      'flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/40 disabled:cursor-not-allowed disabled:hover:bg-transparent',
      selected && 'bg-muted/40',
      className
    )}
  >
    {Icon ? (
      <Icon
        className={cn('size-4 shrink-0', selected ? 'text-foreground' : 'text-muted-foreground')}
        aria-hidden
      />
    ) : null}
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium text-foreground">{label}</span>
      {description ? (
        <span className="block text-xs text-muted-foreground">{description}</span>
      ) : null}
    </span>
    <span
      aria-hidden
      className={cn(
        'flex size-4 shrink-0 items-center justify-center rounded-full border',
        selected ? 'border-primary' : 'border-input'
      )}
    >
      {selected ? <span className="size-2 rounded-full bg-primary" /> : null}
    </span>
  </button>
);

/** The save line under a settings form: the action sits at the left edge, aligned with the rows. */
const SettingsFooter = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => <div className={cn('flex items-center gap-2', className)}>{children}</div>;

/** Mirrors a settings page while it loads: section titles over framed rows. */
const SettingsSkeleton = ({
  sections = [3, 2],
  className,
}: {
  /** Row count per section. */
  sections?: number[];
  className?: string;
}) => (
  <div className={cn('flex flex-col gap-8', className)}>
    {sections.map((rows, sectionIndex) => (
      <div key={sectionIndex} className="space-y-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-64" />
        </div>
        <div className="divide-y divide-border rounded-lg border border-border">
          {Array.from({ length: rows }, (_, rowIndex) => (
            <div
              key={rowIndex}
              className="grid gap-x-6 gap-y-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] sm:items-center"
            >
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

export { SettingsChoice, SettingsFooter, SettingsRow, SettingsSection, SettingsSkeleton };
