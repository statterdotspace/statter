// SPDX-License-Identifier: LicenseRef-Statter-Proprietary
import { Activity, Filter, Hand, Hourglass, Lock, X, type LucideIcon } from 'lucide-react';
import { integrationProviderMeta } from '@/proprietary/entities/integration';
import type { IntegrationProvider } from '@/proprietary/entities/integration';
import { cn } from '@/shared/lib/utils';

/**
 * The isometric picture next to the integration dialogs: Statter on the left,
 * the tracker on the right, issues travelling between them. Same plane, skew
 * and theme tokens as `shared/ui/empty-illustration` and the monitor and
 * alerting scenes, so it follows light/dark on its own; every animation is
 * `motion-safe:` only.
 *
 * - `connection`: the link itself — live, waiting for setup, broken or locked.
 * - `target`: an incident passing the routing rule (or a hand, when only filed
 *   manually) and landing as an issue with its labels.
 */

export type IntegrationSceneState = 'connected' | 'pending' | 'error' | 'locked';

const KEYFRAMES = `
@keyframes its-flow { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -100 } }
@keyframes its-blink { 0%, 100% { opacity: 0.3 } 50% { opacity: 1 } }
@keyframes its-drop { 0% { transform: translateY(-6px); opacity: 0 } 30%, 80% { transform: translateY(0); opacity: 1 } 100% { opacity: 0 } }
`;

const Slab = ({
  x,
  y,
  w,
  h,
  r = 9,
  tone = 'default',
  muted = false,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  tone?: 'default' | 'active' | 'danger';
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
      className={cn(
        'fill-card',
        tone === 'active' && 'stroke-primary',
        tone === 'danger' && 'stroke-destructive',
        tone === 'default' && 'stroke-muted-foreground/30'
      )}
    />
  </g>
);

const SlabIcon = ({
  icon: Icon,
  cx,
  cy,
  size = 16,
  className,
}: {
  icon: LucideIcon;
  cx: number;
  cy: number;
  size?: number;
  className?: string;
}) => (
  <Icon
    x={cx - size / 2}
    y={cy - size / 2}
    size={size}
    strokeWidth={1.5}
    className={cn('text-muted-foreground', className)}
  />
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

/** A dotted wire; a bright dash runs along it while `live`. */
const Wire = ({ d, live, delay = 0 }: { d: string; live: boolean; delay?: number }) => (
  <g>
    <path d={d} strokeDasharray="1.5 2.5" className="stroke-muted-foreground/30" />
    {live ? (
      <path
        d={d}
        pathLength={100}
        strokeDasharray="22 78"
        strokeLinecap="round"
        strokeWidth={1.5}
        style={{ animationDelay: `${delay}ms` }}
        className="stroke-primary opacity-0 motion-safe:animate-[its-flow_1.8s_linear_infinite] motion-safe:opacity-100"
      />
    ) : null}
  </g>
);

const STATTER = { x: 8, y: 6, w: 40, h: 44 };
const TRACKER = { x: 140, y: -10, w: 62, h: 62 };
const LINK_Y = STATTER.y + STATTER.h / 2;

const StatterSlab = ({ muted }: { muted: boolean }) => (
  <g>
    <Slab {...STATTER} muted={muted} />
    <SlabIcon icon={Activity} cx={STATTER.x + 20} cy={STATTER.y + 17} className="text-primary" />
    <Bars x={STATTER.x + 11} y={STATTER.y + 31} widths={[18, 11]} />
  </g>
);

const TrackerSlab = ({
  provider,
  tone,
  muted,
  children,
}: {
  provider: IntegrationProvider | null;
  tone: 'default' | 'active' | 'danger';
  muted: boolean;
  children?: React.ReactNode;
}) => {
  const Icon = provider ? integrationProviderMeta[provider].icon : null;
  const size = 16;

  return (
    <g>
      <Slab {...TRACKER} r={11} tone={tone} muted={muted} />
      {Icon ? (
        <Icon
          x={TRACKER.x + 8}
          y={TRACKER.y + 8}
          style={{ width: size, height: size }}
          className={cn('text-foreground', muted && 'opacity-50')}
        />
      ) : (
        <rect
          x={TRACKER.x + 8}
          y={TRACKER.y + 8}
          width={size}
          height={size}
          rx={4}
          className="fill-muted-foreground/20"
        />
      )}
      <Bars x={TRACKER.x + 30} y={TRACKER.y + 12} widths={[22, 14]} />
      {children}
    </g>
  );
};

/** Stacked issue cards inside the tracker; the top one drops in while live. */
const Issues = ({ live, labelCount }: { live: boolean; labelCount: number }) => {
  const pills = Math.min(3, labelCount);
  return (
    <g>
      {[1, 0].map((index) => {
        const y = TRACKER.y + 30 + index * 6;
        const isTop = index === 0;
        return (
          <g
            key={index}
            className={cn(
              isTop &&
                live &&
                '[transform-box:fill-box] motion-safe:animate-[its-drop_3s_ease-out_infinite]'
            )}
          >
            <rect
              x={TRACKER.x + 8 + index * 3}
              y={y}
              width={46}
              height={22}
              rx={5}
              className={cn(
                'fill-card',
                isTop ? 'stroke-muted-foreground/40' : 'stroke-muted-foreground/20'
              )}
            />
            {isTop ? (
              <g>
                <circle
                  cx={TRACKER.x + 15}
                  cy={y + 7}
                  r={2.5}
                  className={live ? 'fill-emerald-500' : 'fill-muted-foreground/40'}
                />
                <rect
                  x={TRACKER.x + 21}
                  y={y + 6}
                  width={24}
                  height={2.5}
                  rx={1.25}
                  className="fill-muted-foreground/30"
                />
                {Array.from({ length: pills }).map((_, pill) => (
                  <rect
                    key={pill}
                    x={TRACKER.x + 13 + pill * 12}
                    y={y + 13}
                    width={10}
                    height={4}
                    rx={2}
                    className="fill-primary/50"
                  />
                ))}
              </g>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};

interface ConnectionSceneProps {
  state: IntegrationSceneState;
}

const ConnectionScene = ({
  provider,
  state,
}: ConnectionSceneProps & { provider: IntegrationProvider | null }) => {
  const midX = (STATTER.x + STATTER.w + TRACKER.x) / 2;
  const left = `M${STATTER.x + STATTER.w} ${LINK_Y} H${TRACKER.x}`;

  return (
    <g>
      <StatterSlab muted={state === 'locked'} />
      {state === 'error' ? (
        <g>
          <path
            d={`M${STATTER.x + STATTER.w} ${LINK_Y} H${midX - 9}`}
            strokeDasharray="1.5 2.5"
            className="stroke-muted-foreground/30"
          />
          <path
            d={`M${midX + 9} ${LINK_Y} H${TRACKER.x}`}
            strokeDasharray="1.5 2.5"
            className="stroke-muted-foreground/30"
          />
          <circle cx={midX} cy={LINK_Y} r={8} className="fill-card stroke-destructive" />
          <SlabIcon
            icon={X}
            cx={midX}
            cy={LINK_Y}
            size={10}
            className="text-destructive motion-safe:animate-[its-blink_1.6s_ease-in-out_infinite]"
          />
        </g>
      ) : state === 'locked' ? (
        <g>
          <path d={left} strokeDasharray="1.5 2.5" className="stroke-muted-foreground/20" />
          <Slab x={midX - 13} y={LINK_Y - 14} w={26} h={28} r={7} />
          <SlabIcon icon={Lock} cx={midX} cy={LINK_Y} size={12} />
        </g>
      ) : state === 'pending' ? (
        <g>
          <path d={left} strokeDasharray="1.5 4" className="stroke-muted-foreground/40" />
          {[0, 1, 2].map((dot) => (
            <circle
              key={dot}
              cx={midX - 10 + dot * 10}
              cy={LINK_Y}
              r={2.5}
              style={{ animationDelay: `${dot * 300}ms` }}
              className="fill-amber-500 motion-safe:animate-[its-blink_1.4s_ease-in-out_infinite]"
            />
          ))}
        </g>
      ) : (
        <g>
          <Wire d={left} live />
          <Wire d={`M${TRACKER.x} ${LINK_Y + 10} H${STATTER.x + STATTER.w}`} live delay={900} />
        </g>
      )}

      <TrackerSlab
        provider={provider}
        tone={state === 'connected' ? 'active' : state === 'error' ? 'danger' : 'default'}
        muted={state === 'locked'}
      >
        {state === 'pending' ? (
          <SlabIcon
            icon={Hourglass}
            cx={TRACKER.x + TRACKER.w / 2}
            cy={TRACKER.y + 44}
            size={14}
            className="text-amber-600 dark:text-amber-400"
          />
        ) : (
          <Issues live={state === 'connected'} labelCount={1} />
        )}
      </TrackerSlab>
    </g>
  );
};

interface TargetSceneProps {
  /** Filed automatically by a routing rule, or only by hand. */
  routed: boolean;
  labelCount: number;
  enabled: boolean;
}

const TargetScene = ({
  provider,
  routed,
  labelCount,
  enabled,
}: TargetSceneProps & { provider: IntegrationProvider | null }) => {
  const gate = { x: 72, y: 4, w: 40, h: 46 };
  const live = enabled;

  return (
    <g className={cn(!enabled && 'opacity-60')}>
      <StatterSlab muted={false} />
      <Wire d={`M${STATTER.x + STATTER.w} ${LINK_Y} H${gate.x}`} live={live} />
      <Slab {...gate} tone={routed && enabled ? 'active' : 'default'} />
      <SlabIcon
        icon={routed ? Filter : Hand}
        cx={gate.x + gate.w / 2}
        cy={gate.y + 17}
        className={routed && enabled ? 'text-primary' : undefined}
      />
      <Bars x={gate.x + 11} y={gate.y + 31} widths={[18, 11]} />
      <Wire d={`M${gate.x + gate.w} ${LINK_Y} H${TRACKER.x}`} live={live} delay={600} />
      <TrackerSlab provider={provider} tone={enabled ? 'active' : 'default'} muted={!enabled}>
        <Issues live={live} labelCount={labelCount} />
      </TrackerSlab>
    </g>
  );
};

type IntegrationSceneProps = { provider: IntegrationProvider | null; className?: string } & (
  | ({ variant: 'connection' } & ConnectionSceneProps)
  | ({ variant: 'target' } & TargetSceneProps)
);

const IntegrationScene = ({ className, ...props }: IntegrationSceneProps) => (
  <svg
    viewBox="0 0 264 150"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={cn('h-auto w-full', className)}
  >
    <style>{KEYFRAMES}</style>
    <g transform="translate(28 76) skewY(-14)" strokeWidth={1}>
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

      {props.variant === 'connection' ? (
        <ConnectionScene provider={props.provider} state={props.state} />
      ) : (
        <TargetScene
          provider={props.provider}
          routed={props.routed}
          labelCount={props.labelCount}
          enabled={props.enabled}
        />
      )}
    </g>
  </svg>
);

export { IntegrationScene };
