import { Link2, Plus, Sparkles, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

const CARD_WIDTH = 64;
const CARD_HEIGHT = 80;
const CARD_RADIUS = 10;
const THICKNESS = 4;
const ICON_SIZE = 30;

const DEFAULT_ACCENTS: [LucideIcon, LucideIcon, LucideIcon] = [Sparkles, Link2, Plus];

export const EmptyIllustration = ({
  icon: Icon,
  accents = DEFAULT_ACCENTS,
  className,
}: {
  icon: LucideIcon;
  accents?: [LucideIcon, LucideIcon, LucideIcon];
  className?: string;
}) => {
  const [ChipIcon, PillIcon, CoinIcon] = accents;

  return (
    <svg
      viewBox="-16 0 144 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('h-auto w-40', className)}
    >
      <g transform="translate(34 32) skewY(-14)" strokeWidth={1}>
        <rect
          x={14}
          y={16}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          rx={CARD_RADIUS}
          className="stroke-muted-foreground/10"
        />
        <rect
          x={7}
          y={8}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          rx={CARD_RADIUS}
          className="fill-card/40 stroke-muted-foreground/15"
        />
        <rect
          x={-24}
          y={-16}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          rx={CARD_RADIUS}
          className="fill-card stroke-border opacity-50"
        />
        <rect
          x={-12}
          y={-8}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          rx={CARD_RADIUS}
          className="fill-card stroke-border opacity-75"
        />
        <g className="drop-shadow-sm dark:drop-shadow-none">
          <rect
            x={THICKNESS}
            y={THICKNESS}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            rx={CARD_RADIUS}
            className="fill-border stroke-border"
          />
          <rect
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            rx={CARD_RADIUS}
            className="fill-card stroke-muted-foreground/30"
          />
          <Icon
            x={(CARD_WIDTH - ICON_SIZE) / 2}
            y={18}
            size={ICON_SIZE}
            strokeWidth={1.5}
            className="text-muted-foreground"
          />
          <rect x={18} y={58} width={28} height={3} rx={1.5} className="fill-muted-foreground/30" />
          <rect x={24} y={65} width={16} height={3} rx={1.5} className="fill-muted-foreground/20" />
        </g>
        <g className="opacity-80">
          <rect
            x={-44}
            y={-4}
            width={30}
            height={20}
            rx={5}
            className="fill-card stroke-muted-foreground/25"
          />
          <ChipIcon x={-40} y={2} size={8} strokeWidth={1.5} className="text-muted-foreground/70" />
          <rect x={-29} y={3} width={11} height={2} rx={1} className="fill-muted-foreground/30" />
          <rect x={-29} y={9} width={7} height={2} rx={1} className="fill-muted-foreground/20" />
          <rect
            x={-42}
            y={58}
            width={40}
            height={14}
            rx={7}
            className="fill-card stroke-muted-foreground/25"
          />
          <PillIcon
            x={-37}
            y={61}
            size={8}
            strokeWidth={1.5}
            className="text-muted-foreground/70"
          />
          <rect x={-26} y={64} width={18} height={2} rx={1} className="fill-muted-foreground/25" />
          <circle cx={80} cy={22} r={10} className="fill-border stroke-border" />
          <circle cx={78} cy={20} r={10} className="fill-card stroke-muted-foreground/25" />
          <CoinIcon
            x={73}
            y={15}
            size={10}
            strokeWidth={1.5}
            className="text-muted-foreground/70"
          />
        </g>
      </g>
    </svg>
  );
};
