import { BellRing, Filter, UserRound, VolumeX, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

/**
 * The isometric picture next to the alerting dialogs. Same plane, skew and
 * theme tokens as `shared/ui/empty-illustration` and the maintenance scene,
 * so it follows light/dark on its own; every animation is `motion-safe:` only.
 *
 * - `rule`: incident → the rule's filter → the channels it notifies.
 * - `policy`: incident → a staircase, one step per tier.
 * - `rotation`: the pager in the middle, the people taking turns around it.
 */

const KEYFRAMES = `
@keyframes als-flow { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -100 } }
@keyframes als-blink { 0%, 100% { opacity: 0.35 } 50% { opacity: 1 } }
@keyframes als-spin { to { transform: rotate(360deg) } }
`;

const Slab = ({
  x,
  y,
  w,
  h,
  r = 9,
  active = false,
  muted = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  active?: boolean;
  muted?: boolean;
}) => (
  <g className={cn('drop-shadow-sm dark:drop-shadow-none', muted && 'opacity-50')}>
    <rect x={x + 3} y={y + 3} width={w} height={h} rx={r} className="fill-border stroke-border" />
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      className={cn('fill-card', active ? 'stroke-primary' : 'stroke-muted-foreground/30')}
    />
  </g>
);

const SlabIcon = ({
  icon: Icon,
  cx,
  cy,
  size = 16,
  active = false,
}: {
  icon: LucideIcon;
  cx: number;
  cy: number;
  size?: number;
  active?: boolean;
}) => (
  <Icon
    x={cx - size / 2}
    y={cy - size / 2}
    size={size}
    strokeWidth={1.5}
    className={active ? 'text-primary' : 'text-muted-foreground'}
  />
);

/** A dotted wire, with a bright dash travelling along it while `live`. */
const Wire = ({ d, live }: { d: string; live: boolean }) => (
  <g>
    <path d={d} strokeDasharray="1.5 2.5" className="stroke-muted-foreground/30" />
    {live ? (
      <path
        d={d}
        pathLength={100}
        strokeDasharray="22 78"
        strokeLinecap="round"
        strokeWidth={1.5}
        className="stroke-primary opacity-0 motion-safe:animate-[als-flow_1.8s_linear_infinite] motion-safe:opacity-100"
      />
    ) : null}
  </g>
);

const Bars = ({ x, y, widths }: { x: number; y: number; widths: number[] }) => (
  <g>
    {widths.map((width, index) => (
      <rect
        key={index}
        x={x}
        y={y + index * 5}
        width={width}
        height={2.5}
        rx={1.25}
        className={index === 0 ? 'fill-muted-foreground/30' : 'fill-muted-foreground/20'}
      />
    ))}
  </g>
);

const INCIDENT = { x: 8, y: 8, w: 40, h: 40 };

const IncidentSlab = () => (
  <g>
    <Slab {...INCIDENT} />
    <SlabIcon icon={Zap} cx={INCIDENT.x + 20} cy={INCIDENT.y + 17} />
    <Bars x={INCIDENT.x + 11} y={INCIDENT.y + 29} widths={[18, 11]} />
  </g>
);

interface RuleSceneProps {
  /** How many conditions narrow the rule; 0 = catch-all. */
  conditionCount: number;
  channelCount: number;
  escalates: boolean;
}

const RuleScene = ({ conditionCount, channelCount, escalates }: RuleSceneProps) => {
  const silent = channelCount === 0;
  const cards = Math.min(3, Math.max(1, channelCount));
  const filter = { x: 74, y: 4, w: 46, h: 48 };

  return (
    <g>
      <IncidentSlab />
      <Wire d={`M${INCIDENT.x + INCIDENT.w} 28 H${filter.x}`} live />

      <Slab {...filter} active />
      <SlabIcon icon={Filter} cx={filter.x + 23} cy={filter.y + 16} active />
      {conditionCount === 0 ? (
        <Bars x={filter.x + 12} y={filter.y + 30} widths={[22, 14]} />
      ) : (
        Array.from({ length: Math.min(4, conditionCount) }).map((_, index) => (
          <rect
            key={index}
            x={filter.x + 8 + index * 8}
            y={filter.y + 31}
            width={6}
            height={6}
            rx={2}
            className="fill-primary/60"
          />
        ))
      )}

      <Wire d={`M${filter.x + filter.w} 28 H146`} live={!silent} />

      {silent ? (
        <g>
          <Slab x={146} y={8} w={40} h={40} muted />
          <SlabIcon icon={VolumeX} cx={166} cy={28} />
        </g>
      ) : (
        Array.from({ length: cards }).map((_, index) => {
          const y = -8 + index * 22;
          return (
            <g key={index}>
              <Slab x={146 + index * 4} y={y} w={46} h={18} r={6} />
              <SlabIcon
                icon={BellRing}
                cx={146 + index * 4 + 10}
                cy={y + 9}
                size={10}
                active={index === 0}
              />
              <Bars x={146 + index * 4 + 19} y={y + 6} widths={[18, 11]} />
            </g>
          );
        })
      )}

      {escalates && !silent ? (
        <g className="motion-safe:animate-[als-blink_2.4s_ease-in-out_infinite]">
          {[0, 1, 2].map((step) => (
            <rect
              key={step}
              x={198 + step * 6}
              y={44 - step * 8}
              width={5}
              height={6 + step * 8}
              rx={1.5}
              className="fill-primary/70"
            />
          ))}
        </g>
      ) : null}
    </g>
  );
};

interface PolicySceneProps {
  tierCount: number;
  repeats: boolean;
}

const PolicyScene = ({ tierCount, repeats }: PolicySceneProps) => {
  const steps = Math.min(4, Math.max(1, tierCount));
  const stepWidth = 30;
  const startX = 66;

  return (
    <g>
      <IncidentSlab />
      <Wire d={`M${INCIDENT.x + INCIDENT.w} 28 H${startX}`} live />

      {Array.from({ length: steps }).map((_, index) => {
        const x = startX + index * (stepWidth + 5);
        const y = 30 - index * 12;
        const height = 22 + index * 12;
        return (
          <g key={index}>
            <Slab x={x} y={y} w={stepWidth} h={height} r={7} active={index === 0} />
            <circle
              cx={x + stepWidth / 2}
              cy={y + 9}
              r={3.5}
              style={{ animationDelay: `${index * 450}ms` }}
              className={cn(
                index === 0 ? 'fill-primary' : 'fill-muted-foreground/50',
                index > 0 && 'motion-safe:animate-[als-blink_1.8s_ease-in-out_infinite]'
              )}
            />
            <Bars x={x + 8} y={y + 17} widths={[18]} />
          </g>
        );
      })}

      {repeats ? (
        <path
          d={`M${startX + (steps - 1) * (stepWidth + 5) + stepWidth / 2} ${30 - (steps - 1) * 12 - 4} C ${startX + 60} -40, ${startX} -30, ${startX + stepWidth / 2} 26`}
          strokeDasharray="2 3"
          className="stroke-primary/50"
        />
      ) : null}
    </g>
  );
};

interface RotationSceneProps {
  participantCount: number;
  /** Who holds the pager right now; -1 when nobody does. */
  activeIndex: number;
  enabled: boolean;
}

const RotationScene = ({ participantCount, activeIndex, enabled }: RotationSceneProps) => {
  const people = Math.min(6, participantCount);
  const cx = 104;
  const cy = 24;
  const radius = 34;

  return (
    <g className={cn(!enabled && 'opacity-60')}>
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        strokeDasharray="1.5 3"
        className="stroke-muted-foreground/25"
      />
      {enabled && people > 1 ? (
        <g className="[transform-box:fill-box] origin-center motion-safe:animate-[als-spin_8s_linear_infinite]">
          <circle cx={cx} cy={cy} r={radius} className="fill-transparent" />
          <path
            d={`M${cx} ${cy - radius} A${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            strokeWidth={1.5}
            strokeLinecap="round"
            className="stroke-primary/60"
          />
        </g>
      ) : null}

      <Slab x={cx - 20} y={cy - 18} w={40} h={36} active={enabled && activeIndex >= 0} />
      <SlabIcon icon={BellRing} cx={cx} cy={cy - 4} active={enabled && activeIndex >= 0} />
      <Bars x={cx - 9} y={cy + 8} widths={[18]} />

      {people === 0 ? (
        <g>
          <circle
            cx={cx + radius}
            cy={cy}
            r={8}
            strokeDasharray="2 2"
            className="fill-card stroke-muted-foreground/40"
          />
          <SlabIcon icon={UserRound} cx={cx + radius} cy={cy} size={9} />
        </g>
      ) : (
        Array.from({ length: people }).map((_, index) => {
          const angle = (index / people) * 2 * Math.PI - Math.PI / 2;
          const x = cx + radius * Math.cos(angle);
          const y = cy + radius * Math.sin(angle);
          const active = enabled && index === activeIndex;
          return (
            <g key={index}>
              <circle cx={x + 1.5} cy={y + 1.5} r={8} className="fill-border" />
              <circle
                cx={x}
                cy={y}
                r={8}
                className={cn(
                  'fill-card',
                  active ? 'stroke-primary' : 'stroke-muted-foreground/40'
                )}
              />
              <SlabIcon icon={UserRound} cx={x} cy={y} size={9} active={active} />
            </g>
          );
        })
      )}
    </g>
  );
};

type AlertingSceneProps =
  | ({ variant: 'rule' } & RuleSceneProps)
  | ({ variant: 'policy' } & PolicySceneProps)
  | ({ variant: 'rotation' } & RotationSceneProps);

const AlertingScene = ({ className, ...props }: AlertingSceneProps & { className?: string }) => (
  <svg
    viewBox="0 0 264 150"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={cn('h-auto w-full', className)}
  >
    <style>{KEYFRAMES}</style>
    <g transform="translate(28 76) skewY(-14)" strokeWidth={1}>
      {/* the plane */}
      <rect x={4} y={-12} width={212} height={76} rx={14} className="fill-border/60" />
      <rect x={0} y={-16} width={212} height={76} rx={14} className="fill-card/70 stroke-border" />
      {Array.from({ length: 11 }).map((_, index) => (
        <path
          key={index}
          d={`M${17.5 * (index + 1)} -10 V54`}
          strokeDasharray="1 5"
          className="stroke-muted-foreground/20"
        />
      ))}

      {props.variant === 'rule' ? <RuleScene {...props} /> : null}
      {props.variant === 'policy' ? <PolicyScene {...props} /> : null}
      {props.variant === 'rotation' ? <RotationScene {...props} /> : null}
    </g>
  </svg>
);

export { AlertingScene };
