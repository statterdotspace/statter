import type { MaintenanceRecurrence, MaintenanceWindowPhase } from '@/entities/maintenance-window';
import { cn } from '@/shared/lib/utils';

/**
 * An isometric picture of a maintenance window: a calendar on the left with
 * the days it covers, a clock on the right with the window drawn as an arc and
 * a gear that turns while the window is in progress. Same plane and tokens as
 * `shared/ui/empty-illustration` and the monitor type scene, so it follows
 * light/dark on its own. Every animation is `motion-safe:` only.
 */

const KEYFRAMES = `
@keyframes mws-flow { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -100 } }
@keyframes mws-spin { to { transform: rotate(360deg) } }
@keyframes mws-blink { 0%, 100% { opacity: 0.35 } 50% { opacity: 1 } }
`;

const CAL = { x: 14, y: -6, w: 78, h: 62 };
const CLOCK = { x: 122, y: -8, w: 66, h: 66 };
const CX = CLOCK.x + CLOCK.w / 2;
const CY = CLOCK.y + CLOCK.h / 2 - 2;
const DIAL_R = 21;
const ARC_R = 25;
const GEAR = { x: CLOCK.x + CLOCK.w - 4, y: CLOCK.y + CLOCK.h - 6 };

const CELL = { w: 8, h: 7, gap: 2, cols: 7, rows: 4 };
const GRID_X = CAL.x + 5;
const GRID_Y = CAL.y + 18;

/** Eight teeth with flat tops, built once. */
const GEAR_PATH = (() => {
  const outer = 11;
  const inner = 8;
  const points: string[] = [];
  for (let tooth = 0; tooth < 8; tooth += 1) {
    const base = (tooth * Math.PI) / 4;
    for (const [radius, offset] of [
      [inner, -0.28],
      [outer, -0.16],
      [outer, 0.16],
      [inner, 0.28],
    ] as const) {
      const angle = base + offset;
      points.push(
        `${(GEAR.x + radius * Math.cos(angle)).toFixed(2)} ${(GEAR.y + radius * Math.sin(angle)).toFixed(2)}`
      );
    }
  }
  return `M${points.join(' L')} Z`;
})();

/** Cells (row-major, Monday first) the window falls on in a four-week view. */
const highlightedCells = (
  recurrence: MaintenanceRecurrence,
  weekdays: number[],
  monthDay: number
): Set<number> => {
  if (recurrence === 'weekly') {
    const cols = weekdays.map((day) => (day + 6) % 7);
    return new Set(
      Array.from({ length: CELL.rows }).flatMap((_, row) =>
        cols.map((col) => row * CELL.cols + col)
      )
    );
  }
  if (recurrence === 'monthly') return new Set([(Math.max(1, monthDay) - 1) % 28]);
  return new Set([9]);
};

const polar = (minutes: number, radius: number) => {
  // 12-hour dial, 12 o'clock at the top.
  const angle = ((minutes % 720) / 720) * 2 * Math.PI - Math.PI / 2;
  return { x: CX + radius * Math.cos(angle), y: CY + radius * Math.sin(angle) };
};

/** The window as an arc around the dial; anything ≥ 12h closes the circle. */
const arcPath = (startMinutes: number, durationMinutes: number): string | null => {
  if (durationMinutes <= 0) return null;
  const sweep = Math.min(durationMinutes, 719);
  const from = polar(startMinutes, ARC_R);
  const to = polar(startMinutes + sweep, ARC_R);
  const large = sweep > 360 ? 1 : 0;
  return `M${from.x.toFixed(2)} ${from.y.toFixed(2)} A${ARC_R} ${ARC_R} 0 ${large} 1 ${to.x.toFixed(2)} ${to.y.toFixed(2)}`;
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

interface MaintenanceSceneProps {
  phase: MaintenanceWindowPhase;
  recurrence: MaintenanceRecurrence;
  weekdays: number[];
  monthDay: number;
  /** Local start of the window, minutes since midnight. */
  startMinutes: number;
  durationMinutes: number;
  className?: string;
}

const MaintenanceScene = ({
  phase,
  recurrence,
  weekdays,
  monthDay,
  startMinutes,
  durationMinutes,
  className,
}: MaintenanceSceneProps) => {
  const isActive = phase === 'in_progress';
  const isDone = phase === 'completed';
  const cells = highlightedCells(recurrence, weekdays, monthDay);
  const arc = arcPath(startMinutes, durationMinutes);
  const hourHand = polar(startMinutes, 11);
  const link = `M${CAL.x + CAL.w} ${CAL.y + CAL.h / 2} H${CLOCK.x}`;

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

        {/* calendar → clock: traffic only while the window is open */}
        <path d={link} strokeDasharray="1.5 2.5" className="stroke-muted-foreground/30" />
        {isActive ? (
          <path
            d={link}
            pathLength={100}
            strokeDasharray="20 80"
            strokeLinecap="round"
            strokeWidth={1.5}
            className="stroke-primary opacity-0 motion-safe:animate-[mws-flow_1.8s_linear_infinite] motion-safe:opacity-100"
          />
        ) : null}

        <g className={cn(isDone && 'opacity-70')}>
          {/* the calendar */}
          <Slab {...CAL} r={9} />
          <path
            d={`M${CAL.x} ${CAL.y + 12} H${CAL.x + CAL.w}`}
            className="stroke-muted-foreground/30"
          />
          {[CAL.x + 18, CAL.x + CAL.w - 18].map((x) => (
            <rect
              key={x}
              x={x - 1.5}
              y={CAL.y - 3}
              width={3}
              height={8}
              rx={1.5}
              className="fill-card stroke-muted-foreground/60"
            />
          ))}
          <rect
            x={CAL.x + 28}
            y={CAL.y + 4.5}
            width={22}
            height={3}
            rx={1.5}
            className="fill-muted-foreground/30"
          />
          {Array.from({ length: CELL.rows * CELL.cols }).map((_, index) => {
            const col = index % CELL.cols;
            const row = Math.floor(index / CELL.cols);
            const on = cells.has(index);
            return (
              <rect
                key={index}
                x={GRID_X + col * (CELL.w + CELL.gap)}
                y={GRID_Y + row * (CELL.h + CELL.gap)}
                width={CELL.w}
                height={CELL.h}
                rx={1.5}
                style={on && !isDone ? { animationDelay: `${row * 250}ms` } : undefined}
                className={cn(
                  !on && 'fill-muted-foreground/10',
                  on && isActive && 'fill-primary',
                  on &&
                    phase === 'scheduled' &&
                    'fill-muted-foreground/60 motion-safe:animate-[mws-blink_2.4s_ease-in-out_infinite]',
                  on && isDone && 'fill-muted-foreground/35'
                )}
              />
            );
          })}

          {/* the clock */}
          <Slab {...CLOCK} />
          <circle cx={CX} cy={CY} r={DIAL_R} className="fill-card stroke-muted-foreground/50" />
          {Array.from({ length: 12 }).map((_, index) => {
            const outer = polar(index * 60, DIAL_R - 2);
            const inner = polar(index * 60, index % 3 === 0 ? DIAL_R - 6 : DIAL_R - 4);
            return (
              <path
                key={index}
                d={`M${outer.x.toFixed(2)} ${outer.y.toFixed(2)} L${inner.x.toFixed(2)} ${inner.y.toFixed(2)}`}
                className="stroke-muted-foreground/50"
              />
            );
          })}
          {arc ? (
            <path
              d={arc}
              strokeWidth={3}
              strokeLinecap="round"
              strokeDasharray={phase === 'scheduled' ? '3 3' : undefined}
              className={cn(
                isActive && 'stroke-primary',
                phase === 'scheduled' && 'stroke-foreground/50',
                isDone && 'stroke-muted-foreground/40'
              )}
            />
          ) : null}
          {/* hour hand points at the start of the window */}
          <path
            d={`M${CX} ${CY} L${hourHand.x.toFixed(2)} ${hourHand.y.toFixed(2)}`}
            strokeWidth={1.8}
            strokeLinecap="round"
            className="stroke-foreground/80"
          />
          {/* minute hand sweeps unless the window is over */}
          <g
            className={cn(
              '[transform-box:fill-box] origin-center',
              !isDone && 'motion-safe:animate-[mws-spin_6s_linear_infinite]'
            )}
          >
            <circle cx={CX} cy={CY} r={DIAL_R - 3} className="fill-transparent" />
            <path
              d={`M${CX} ${CY} V${CY - (DIAL_R - 5)}`}
              strokeWidth={1.2}
              strokeLinecap="round"
              className="stroke-muted-foreground"
            />
          </g>
          <circle cx={CX} cy={CY} r={1.8} className="fill-foreground/80" />

          {/* the gear: turns only while the work is happening */}
          <g
            className={cn(
              '[transform-box:fill-box] origin-center',
              isActive && 'motion-safe:animate-[mws-spin_5s_linear_infinite]'
            )}
          >
            <path
              d={GEAR_PATH}
              strokeLinejoin="round"
              className={cn(
                'fill-card',
                isActive ? 'stroke-primary' : 'stroke-muted-foreground/60'
              )}
            />
            <circle
              cx={GEAR.x}
              cy={GEAR.y}
              r={3.5}
              className={cn(isActive ? 'stroke-primary' : 'stroke-muted-foreground/60')}
            />
          </g>
        </g>

        {/* done: a check on the clock's corner */}
        {isDone ? (
          <g>
            <circle cx={CLOCK.x + CLOCK.w - 2} cy={CLOCK.y + 2} r={8} className="fill-border" />
            <circle
              cx={CLOCK.x + CLOCK.w - 4}
              cy={CLOCK.y}
              r={8}
              className="fill-card stroke-muted-foreground/50"
            />
            <path
              d={`M${CLOCK.x + CLOCK.w - 8} ${CLOCK.y} l3 3 l5 -6`}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-foreground/80"
            />
          </g>
        ) : null}
      </g>
    </svg>
  );
};

export { MaintenanceScene };
