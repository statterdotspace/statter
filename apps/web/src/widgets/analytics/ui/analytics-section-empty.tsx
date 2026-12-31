import type { LucideIcon } from 'lucide-react';
import { EmptyIllustration } from '@/shared/ui/empty-illustration';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@statter/ui/components/empty';

/** The illustrated placeholder a section shows when its period has no data. */
const AnalyticsSectionEmpty = ({
  icon,
  accents,
  title,
  description,
  className,
  illustrationClassName = 'w-24',
  style,
}: {
  icon: LucideIcon;
  accents?: [LucideIcon, LucideIcon, LucideIcon];
  title: string;
  description?: string;
  className?: string;
  illustrationClassName?: string;
  style?: React.CSSProperties;
}) => (
  <Empty className={className} style={style}>
    <EmptyHeader>
      <EmptyMedia>
        <EmptyIllustration icon={icon} accents={accents} className={illustrationClassName} />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      {description ? <EmptyDescription>{description}</EmptyDescription> : null}
    </EmptyHeader>
  </Empty>
);

export { AnalyticsSectionEmpty };
