import type { StatusPageIncidentImpact, StatusPageIncidentStatus } from '@/entities/status-page';
import { cn } from '@/shared/lib/utils';

/**
 * An isometric picture of where an incident stands: the affected service on
 * the left with an alarm beacon that pulses as hard as the impact, and on the
 * right the stage of the response — a radar sweep while investigating, a
 * locked reticle once identified, a calm pulse while monitoring and a shield
 * with a check when resolved. Same plane and tokens as
 * `shared/ui/empty-illustration` and the monitor type scene; every animation
 * is `motion-safe:` only.
 */

const KEYFRAMES = `
@keyframes iss-flow { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -100 } }
@keyframes iss-draw { from { stroke-dashoffset: 100 } to { stroke-dashoffset: -100 } }
@keyframes iss-spin { to { transform: rotate(360deg) } }
@keyframes iss-blink { 0%, 100% { opacity: 0.3 } 50% { opacity: 1 } }
@keyframes iss-ripple { from { transform: scale(0.5); opacity: 0.7 } to { transform: scale(2.4); opacity: 0 } }
@keyframes iss-lock { 0%, 100% { transform: scale(1) } 50% { transform: scale(0.86) } }
`;

const SERVICE = { x: 18, y: 2, w: 44, h: 52 };
const TARGET = { x: 128, y: -4, w: 60, h: 62 };
const CX = TARGET.x + TARGET.w / 2;
const CY = TARGET.y + TARGET.h / 2;
const LINK_Y = SERVICE.y + SERVICE.h / 2;
const BEACON = { x: SERVICE.x + SERVICE.w / 2, y: SERVICE.y - 2 };

/** How the beacon on the service behaves for each impact. */
const beaconClass: Record<StatusPageIncidentImpact, string> = {
  none: 'fill-muted-foreground/30',
  minor: 'fill-destructive/50 motion-safe:animate-[iss-blink_2.4s_ease-in-out_infinite]',
  major: 'fill-destructive/80 motion-safe:animate-[iss-blink_1.5s_ease-in-out_infinite]',
  critical: 'fill-destructive motion-safe:animate-[iss-blink_0.9s_ease-in-out_infinite]',
};

const Slab = ({
  x,
  y,
  w,
  h,
  r = 10,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
}) => (
  <g className="drop-shadow-sm dark:drop-shadow-none">
    <rect x={x + 3} y={y + 3} width={w} height={h} rx={r} className="fill-border stroke-border" />
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={r}
      className="fill-card stroke-muted-foreground/30"
    />
  </g>
);

const Investigating = () => (
  <g>
    {[8, 15, 22].map((r) => (
      <circle key={r} cx={CX} cy={CY} r={r} className="stroke-muted-foreground/30" />
    ))}
    <path
      d={`M${CX - 22} ${CY} H${CX + 22} M${CX} ${CY - 22} V${CY + 22}`}
      className="stroke-muted-foreground/20"
    />
    <g className="[transform-box:fill-box] origin-center motion-safe:animate-[iss-spin_3s_linear_infinite]">
      <circle cx={CX} cy={CY} r={22} className="fill-transparent" />
      <path
        d={`M${CX} ${CY} L${CX} ${CY - 22} A22 22 0 0 1 ${CX + 15.5} ${CY - 15.5} Z`}
        className="fill-foreground/10 stroke-none"
      />
      <path d={`M${CX} ${CY} V${CY - 22}`} strokeWidth={1.4} className="stroke-foreground/70" />
    </g>
    <circle
      cx={CX + 9}
      cy={CY - 8}
      r={2.2}
      className="fill-destructive motion-safe:animate-[iss-blink_1.5s_ease-in-out_infinite]"
    />
  </g>
);

const Identified = () => (
  <g>
    <circle cx={CX} cy={CY} r={20} strokeDasharray="2 4" className="stroke-muted-foreground/40" />
    <g className="[transform-box:fill-box] origin-center motion-safe:animate-[iss-lock_2s_ease-in-out_infinite]">
      <rect
        x={CX - 13}
        y={CY - 13}
        width={26}
        height={26}
        className="fill-transparent stroke-none"
      />
      {[
        `M${CX - 13} ${CY - 6} V${CY - 13} H${CX - 6}`,
        `M${CX + 6} ${CY - 13} H${CX + 13} V${CY - 6}`,
        `M${CX + 13} ${CY + 6} V${CY + 13} H${CX + 6}`,
        `M${CX - 6} ${CY + 13} H${CX - 13} V${CY + 6}`,
      ].map((d) => (
        <path
          key={d}
          d={d}
          strokeWidth={1.6}
          strokeLinecap="round"
          className="stroke-foreground/80"
        />
      ))}
    </g>
    <circle cx={CX} cy={CY} r={3} className="fill-destructive" />
    <path
      d={`M${CX - 20} ${CY} H${CX - 6} M${CX + 6} ${CY} H${CX + 20} M${CX} ${CY - 20} V${CY - 6} M${CX} ${CY + 6} V${CY + 20}`}
      className="stroke-muted-foreground/40"
    />
  </g>
);

const PULSE = `M${TARGET.x + 6} ${CY + 3} H${CX - 14} L${CX - 10} ${CY - 4} L${CX - 5} ${CY + 9} L${CX} ${CY - 12} L${CX + 5} ${CY + 6} L${CX + 9} ${CY + 3} H${TARGET.x + TARGET.w - 6}`;

const Monitoring = () => (
  <g>
    <path
      d={PULSE}
      pathLength={100}
      strokeWidth={1.5}
      strokeLinejoin="round"
      className="stroke-muted-foreground/25"
    />
    <path
      d={PULSE}
      pathLength={100}
      strokeDasharray="100 100"
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
      className="stroke-foreground/80 [stroke-dashoffset:0] motion-safe:animate-[iss-draw_3s_ease-in-out_infinite]"
    />
    {[TARGET.x + 12, TARGET.x + 20, TARGET.x + 28].map((x, index) => (
      <rect
        key={x}
        x={x}
        y={TARGET.y + TARGET.h - 12}
        width={5}
        height={3}
        rx={1.5}
        style={{ animationDelay: `${index * 400}ms` }}
        className="fill-muted-foreground/50 motion-safe:animate-[iss-blink_1.8s_ease-in-out_infinite]"
      />
    ))}
  </g>
);

const Resolved = () => (
  <g>
    <circle
      cx={CX}
      cy={CY}
      r={10}
      className="stroke-muted-foreground/40 opacity-0 [transform-box:fill-box] origin-center motion-safe:animate-[iss-ripple_3s_ease-out_infinite]"
    />
    <path
      d={`M${CX} ${CY - 17} L${CX + 14} ${CY - 11} V${CY + 1} C${CX + 14} ${CY + 9} ${CX + 7} ${CY + 14} ${CX} ${CY + 17} C${CX - 7} ${CY + 14} ${CX - 14} ${CY + 9} ${CX - 14} ${CY + 1} V${CY - 11} Z`}
      strokeLinejoin="round"
      className="fill-card stroke-foreground/70"
      strokeWidth={1.4}
    />
    <path
      d={`M${CX - 6} ${CY} l4 4 l8 -9`}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-foreground/90"
    />
  </g>
);

interface IncidentStageSceneProps {
  status: StatusPageIncidentStatus;
  impact: StatusPageIncidentImpact;
  /** Affected components; each extra one stacks a ghost service behind ours. */
  componentCount?: number;
  className?: string;
}

const IncidentStageScene = ({
  status,
  impact,
  componentCount = 1,
  className,
}: IncidentStageSceneProps) => {
  const isResolved = status === 'resolved';
  const alarm: StatusPageIncidentImpact = isResolved ? 'none' : impact;
  const ghosts = Math.min(Math.max(componentCount - 1, 0), 2);
  const link = `M${SERVICE.x + SERVICE.w} ${LINK_Y} H${TARGET.x}`;

  return (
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
        <rect x={4} y={-12} width={204} height={76} rx={14} className="fill-border/60" />
        <rect
          x={0}
          y={-16}
          width={204}
          height={76}
          rx={14}
          className="fill-card/70 stroke-border"
        />
        {Array.from({ length: 11 }).map((_, index) => (
          <path
            key={index}
            d={`M${17 * (index + 1)} -10 V54`}
            strokeDasharray="1 5"
            className="stroke-muted-foreground/20"
          />
        ))}

        {/* service ↔ response */}
        <path d={link} strokeDasharray="1.5 2.5" className="stroke-muted-foreground/30" />
        <path
          d={link}
          pathLength={100}
          strokeDasharray="14 86"
          strokeLinecap="round"
          strokeWidth={1.5}
          className={cn(
            'opacity-0 motion-safe:opacity-100',
            isResolved
              ? 'stroke-muted-foreground/50 motion-safe:animate-[iss-flow_4s_linear_infinite]'
              : 'stroke-foreground/70 motion-safe:animate-[iss-flow_2s_linear_infinite]'
          )}
        />

        {/* affected components: ours plus ghosts */}
        {Array.from({ length: ghosts }).map((_, index) => (
          <rect
            key={index}
            x={SERVICE.x - 7 * (ghosts - index)}
            y={SERVICE.y - 7 * (ghosts - index)}
            width={SERVICE.w}
            height={SERVICE.h}
            rx={8}
            className="fill-card stroke-border opacity-60"
          />
        ))}
        <Slab {...SERVICE} r={8} />
        {[12, 24, 36].map((offset, index) => (
          <g key={offset}>
            <rect
              x={SERVICE.x + 7}
              y={SERVICE.y + offset - 3}
              width={SERVICE.w - 14}
              height={8}
              rx={2.5}
              className="fill-muted-foreground/10 stroke-muted-foreground/30"
            />
            <circle
              cx={SERVICE.x + SERVICE.w - 11}
              cy={SERVICE.y + offset + 1}
              r={1.4}
              className={cn(
                !isResolved && index === 1 && impact !== 'none'
                  ? 'fill-destructive'
                  : 'fill-muted-foreground/50'
              )}
            />
          </g>
        ))}

        {/* the beacon */}
        {alarm === 'critical' ? (
          <circle
            cx={BEACON.x}
            cy={BEACON.y - 3}
            r={5}
            className="fill-destructive/40 opacity-0 [transform-box:fill-box] origin-center motion-safe:animate-[iss-ripple_1.2s_ease-out_infinite]"
          />
        ) : null}
        <path
          d={`M${BEACON.x - 6} ${BEACON.y + 1} V${BEACON.y - 2} a6 6 0 0 1 12 0 V${BEACON.y + 1} Z`}
          className={cn('stroke-muted-foreground/50', beaconClass[alarm])}
        />
        <rect
          x={BEACON.x - 8}
          y={BEACON.y + 1}
          width={16}
          height={3}
          rx={1.5}
          className="fill-card stroke-muted-foreground/50"
        />

        {/* the response */}
        <Slab {...TARGET} />
        {status === 'investigating' ? <Investigating /> : null}
        {status === 'identified' ? <Identified /> : null}
        {status === 'monitoring' ? <Monitoring /> : null}
        {isResolved ? <Resolved /> : null}
      </g>
    </svg>
  );
};

export { IncidentStageScene };
