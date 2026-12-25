import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

/** A titled group of fields with one sentence on what it controls. */
const FormSection = ({
  step,
  title,
  description,
  aside,
  className,
  children,
}: {
  step?: number;
  title: string;
  description?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  <section className={cn('flex flex-col gap-3', className)}>
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        {step ? (
          <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground tabular-nums">
            {step}
          </span>
        ) : null}
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {aside}
    </div>
    <div className={cn('flex flex-col gap-3', step && 'sm:pl-7.5')}>{children}</div>
  </section>
);

/** The red line under a field, tied to it with `aria-describedby`. */
const FieldError = ({ id, children }: { id: string; children: ReactNode }) =>
  children ? (
    <p id={id} role="alert" className="text-xs text-destructive">
      {children}
    </p>
  ) : null;

/** Toggleable chip used for the "when" conditions — reads better than a row of checkboxes. */
const ChoiceChip = ({
  checked,
  onToggle,
  children,
}: {
  checked: boolean;
  onToggle: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-pressed={checked}
    onClick={onToggle}
    className={cn(
      'inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      checked
        ? 'border-primary/40 bg-primary/10 text-foreground'
        : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
    )}
  >
    {children}
  </button>
);

export { ChoiceChip, FieldError, FormSection };
