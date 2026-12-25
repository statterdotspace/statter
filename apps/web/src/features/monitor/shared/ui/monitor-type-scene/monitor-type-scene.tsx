import type { ReactNode } from 'react';
import { Cpu, Radar } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { monitorTypeIcon } from '@/entities/monitor';
import type { MonitorType } from '@/entities';
import { cn } from '@/shared/lib/utils';

/**
 * An isometric picture of what a monitor of this type does: our probe on the
 * left, the target on the right, traffic between them. Same plane and tokens as
 * `shared/ui/empty-illustration`, so it follows light/dark on its own. Every
 * animation is `motion-safe:` only.
 */

type SceneFamily = 'web' | 'heartbeat' | 'ping' | 'tcp' | 'dns' | 'ssl' | 'database';

const familyByType: Record<MonitorType, SceneFamily> = {
  http: 'web',
  https: 'web',
  heartbeat: 'heartbeat',
  ping: 'ping',
  tcp: 'tcp',
  dns: 'dns',
  ssl: 'ssl',
  postgres: 'database',
  mysql: 'database',
  mongodb: 'database',
  redis: 'database',
};

const KEYFRAMES = `
@keyframes mts-flow { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -100 } }
@keyframes mts-draw { from { stroke-dashoffset: 100 } to { stroke-dashoffset: -100 } }
@keyframes mts-ripple { from { transform: scale(0.4); opacity: 0.7 } to { transform: scale(2.2); opacity: 0 } }
@keyframes mts-spin { to { transform: rotate(360deg) } }
@keyframes mts-turn { 0%, 100% { transform: scaleX(1) } 50% { transform: scaleX(0.15) } }
@keyframes mts-blink { 0%, 100% { opacity: 0.35 } 50% { opacity: 1 } }
`;

const PROBE = { x: 16, y: 4, w: 40, h: 46 };
const TARGET = { x: 128, y: -4, w: 60, h: 62 };
const CX = TARGET.x + TARGET.w / 2;
const CY = TARGET.y + TARGET.h / 2;
const LINK_Y = PROBE.y + PROBE.h / 2;

const Slab = ({
  x,
  y,
  w,
  h,
  r = 10,
  className,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  className?: string;
}) => (
  <g className={cn('drop-shadow-sm dark:drop-shadow-none', className)}>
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

/** A link between probe and target with a dash of traffic running along it. */
const Flow = ({
  d,
  delay = 0,
  reverse = false,
}: {
  d: string;
  delay?: number;
  reverse?: boolean;
}) => (
  <g>
    <path d={d} pathLength={100} strokeDasharray="1.5 2.5" className="stroke-muted-foreground/30" />
    <path
      d={d}
      pathLength={100}
      strokeDasharray="14 86"
      strokeLinecap="round"
      strokeWidth={1.5}
      style={{ animationDelay: `${delay}ms`, animationDirection: reverse ? 'reverse' : undefined }}
      className="stroke-foreground/70 opacity-0 motion-safe:animate-[mts-flow_2.2s_linear_infinite] motion-safe:opacity-100"
    />
  </g>
);

const CenterIcon = ({ icon: Icon, size = 22 }: { icon: LucideIcon; size?: number }) => (
  <Icon
    x={CX - size / 2}
    y={CY - size / 2}
    size={size}
    strokeWidth={1.5}
    className="text-muted-foreground"
  />
);

const WebTarget = () => (
  <g className="stroke-muted-foreground/70" strokeWidth={1.2}>
    <circle cx={CX} cy={CY} r={18} />
    <ellipse
      cx={CX}
      cy={CY}
      rx={7}
      ry={18}
      className="[transform-box:fill-box] origin-center motion-safe:animate-[mts-turn_4s_ease-in-out_infinite]"
    />
    <path d={`M${CX - 18} ${CY} H${CX + 18}`} />
    <path d={`M${CX - 15} ${CY - 9} Q${CX} ${CY - 5} ${CX + 15} ${CY - 9}`} />
    <path d={`M${CX - 15} ${CY + 9} Q${CX} ${CY + 5} ${CX + 15} ${CY + 9}`} />
  </g>
);

const HeartbeatTarget = () => (
  <g>
    <path
      d={`M${TARGET.x + 6} ${CY + 3} H${CX - 14} L${CX - 10} ${CY - 6} L${CX - 5} ${CY + 12} L${CX} ${CY - 16} L${CX + 5} ${CY + 8} L${CX + 9} ${CY + 3} H${TARGET.x + TARGET.w - 6}`}
      pathLength={100}
      className="stroke-muted-foreground/25"
      strokeWidth={1.5}
      strokeLinejoin="round"
    />
    <path
      d={`M${TARGET.x + 6} ${CY + 3} H${CX - 14} L${CX - 10} ${CY - 6} L${CX - 5} ${CY + 12} L${CX} ${CY - 16} L${CX + 5} ${CY + 8} L${CX + 9} ${CY + 3} H${TARGET.x + TARGET.w - 6}`}
      pathLength={100}
      strokeDasharray="100 100"
      strokeWidth={1.5}
      strokeLinejoin="round"
      strokeLinecap="round"
      className="stroke-foreground/80 [stroke-dashoffset:0] motion-safe:animate-[mts-draw_2.4s_ease-in-out_infinite]"
    />
  </g>
);

const PingTarget = ({ icon }: { icon: LucideIcon }) => (
  <g>
    {[0, 700, 1400].map((delay) => (
      <circle
        key={delay}
        cx={CX}
        cy={CY}
        r={10}
        style={{ animationDelay: `${delay}ms` }}
        className="stroke-muted-foreground/50 opacity-0 [transform-box:fill-box] origin-center motion-safe:animate-[mts-ripple_2.1s_ease-out_infinite]"
      />
    ))}
    <CenterIcon icon={icon} size={20} />
  </g>
);

/** The open port: a socket on the target's edge that the handshake plugs into. */
const TcpTarget = ({ icon }: { icon: LucideIcon }) => (
  <g>
    <rect
      x={TARGET.x - 4}
      y={LINK_Y - 10}
      width={8}
      height={20}
      rx={3}
      className="fill-card stroke-muted-foreground/60"
    />
    {[LINK_Y - 5, LINK_Y + 5].map((y, index) => (
      <circle
        key={y}
        cx={TARGET.x}
        cy={y}
        r={1.5}
        style={{ animationDelay: `${index * 1100}ms` }}
        className="fill-muted-foreground motion-safe:animate-[mts-blink_2.2s_ease-in-out_infinite]"
      />
    ))}
    <CenterIcon icon={icon} size={20} />
  </g>
);

const DnsTarget = () => {
  const root = { x: CX, y: TARGET.y + 13 };
  const leaves = [CX - 17, CX, CX + 17].map((x) => ({ x, y: TARGET.y + TARGET.h - 13 }));
  return (
    <g strokeWidth={1.2}>
      {leaves.map((leaf) => (
        <path
          key={leaf.x}
          d={`M${root.x} ${root.y} V${CY} H${leaf.x} V${leaf.y}`}
          className="stroke-muted-foreground/40"
        />
      ))}
      <circle cx={root.x} cy={root.y} r={4} className="fill-card stroke-muted-foreground/70" />
      {leaves.map((leaf, index) => (
        <circle
          key={leaf.x}
          cx={leaf.x}
          cy={leaf.y}
          r={3.5}
          style={{ animationDelay: `${index * 400}ms` }}
          className="fill-muted-foreground stroke-muted-foreground/70 motion-safe:animate-[mts-blink_1.8s_ease-in-out_infinite]"
        />
      ))}
    </g>
  );
};

const SslTarget = ({ icon }: { icon: LucideIcon }) => (
  <g>
    <g className="[transform-box:fill-box] origin-center motion-safe:animate-[mts-spin_9s_linear_infinite]">
      <circle cx={CX} cy={CY} r={22} strokeDasharray="2 4" className="stroke-muted-foreground/50" />
      <circle cx={CX + 22} cy={CY} r={3} className="fill-card stroke-muted-foreground/80" />
    </g>
    <CenterIcon icon={icon} size={20} />
  </g>
);

const DatabaseTarget = () => (
  <g strokeWidth={1.2}>
    {[CY + 10, CY, CY - 10].map((y, index) => (
      <g key={y}>
        <path
          d={`M${CX - 17} ${y - 6} v8 a17 5 0 0 0 34 0 v-8`}
          className="fill-card stroke-muted-foreground/60"
        />
        <ellipse
          cx={CX}
          cy={y - 6}
          rx={17}
          ry={5}
          className={cn(
            'fill-card stroke-muted-foreground/60',
            index === 2 && 'motion-safe:animate-[mts-blink_2s_ease-in-out_infinite]'
          )}
        />
      </g>
    ))}
  </g>
);

const flows: Record<SceneFamily, ReactNode> = {
  web: (
    <>
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} Q92 6 ${TARGET.x} ${CY - 12}`} delay={0} />
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} H${TARGET.x}`} delay={500} />
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} Q92 46 ${TARGET.x} ${CY + 12}`} delay={1000} />
    </>
  ),
  heartbeat: <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} H${TARGET.x}`} />,
  ping: <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} H${TARGET.x}`} />,
  tcp: (
    <>
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y - 5} H${TARGET.x}`} />
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y + 5} H${TARGET.x}`} delay={1100} reverse />
    </>
  ),
  dns: (
    <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} Q92 ${LINK_Y - 20} ${TARGET.x} ${TARGET.y + 13}`} />
  ),
  ssl: <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} H${TARGET.x}`} />,
  database: (
    <>
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y} H${TARGET.x}`} />
      <Flow d={`M${PROBE.x + PROBE.w} ${LINK_Y + 6} H${TARGET.x}`} delay={1100} reverse />
    </>
  ),
};

interface MonitorTypeSceneProps {
  type: MonitorType;
  /** How many regions check it; each extra one stacks a ghost probe behind ours. */
  regionCount?: number;
  className?: string;
}

const MonitorTypeScene = ({ type, regionCount = 1, className }: MonitorTypeSceneProps) => {
  const family = familyByType[type] ?? 'web';
  const icon = monitorTypeIcon[type];
  // For a heartbeat the traffic runs the other way: the job calls us.
  const ProbeIcon = family === 'heartbeat' ? Cpu : Radar;
  const ghosts = family === 'heartbeat' ? 0 : Math.min(Math.max(regionCount - 1, 0), 2);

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

        {flows[family]}

        {/* probes: one per region, the extra ones as ghosts */}
        {Array.from({ length: ghosts }).map((_, index) => (
          <rect
            key={index}
            x={PROBE.x - 7 * (ghosts - index)}
            y={PROBE.y - 7 * (ghosts - index)}
            width={PROBE.w}
            height={PROBE.h}
            rx={8}
            className="fill-card stroke-border opacity-60"
          />
        ))}
        <Slab {...PROBE} r={8} />
        <ProbeIcon
          x={PROBE.x + (PROBE.w - 18) / 2}
          y={PROBE.y + 9}
          size={18}
          strokeWidth={1.5}
          className="text-muted-foreground"
        />
        <rect
          x={PROBE.x + 10}
          y={PROBE.y + 33}
          width={20}
          height={2.5}
          rx={1.25}
          className="fill-muted-foreground/30"
        />
        <rect
          x={PROBE.x + 14}
          y={PROBE.y + 38}
          width={12}
          height={2.5}
          rx={1.25}
          className="fill-muted-foreground/20"
        />

        {/* the target */}
        <Slab {...TARGET} />
        {family === 'web' ? <WebTarget /> : null}
        {family === 'heartbeat' ? <HeartbeatTarget /> : null}
        {family === 'ping' ? <PingTarget icon={icon} /> : null}
        {family === 'tcp' ? <TcpTarget icon={icon} /> : null}
        {family === 'dns' ? <DnsTarget /> : null}
        {family === 'ssl' ? <SslTarget icon={icon} /> : null}
        {family === 'database' ? <DatabaseTarget /> : null}
      </g>
    </svg>
  );
};

export { MonitorTypeScene };
