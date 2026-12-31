import type { LucideIcon } from 'lucide-react';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';

/**
 * The placeholder a list or section shows when it has nothing to render: the
 * stacked-cards illustration, a title, an optional hint and action.
 */
const SectionEmpty = ({
  icon,
  accents,
  title,
  description,
  action,
  className,
  illustrationClassName,
}: {
  icon?: LucideIcon;
  accents?: [LucideIcon, LucideIcon, LucideIcon];
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  illustrationClassName?: string;
}) => (
  <Empty className={className}>
    <EmptyHeader>
      {icon ? (
        <EmptyMedia>
          <EmptyIllustration icon={icon} accents={accents} className={illustrationClassName} />
        </EmptyMedia>
      ) : null}
      <EmptyTitle>{title}</EmptyTitle>
      {description ? <EmptyDescription>{description}</EmptyDescription> : null}
    </EmptyHeader>
    {action ? <EmptyContent>{action}</EmptyContent> : null}
  </Empty>
);

export { SectionEmpty };
